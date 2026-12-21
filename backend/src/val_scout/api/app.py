import base64
import gc
import secrets
import time
from collections import OrderedDict, deque
from typing import TYPE_CHECKING, Any

from fastapi import FastAPI, Request, Response, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.staticfiles import StaticFiles
from starlette.exceptions import HTTPException

from val_scout.api.cache import AnswerCache, Next
from val_scout.api.errors import error_response, install_handlers
from val_scout.api.responses import GATES
from val_scout.api.routes import routers
from val_scout.dao.answers import AnswerDao
from val_scout.dao.catalog import Catalog
from val_scout.dao.engine import connect
from val_scout.dao.profiles import LOGOS_URL, Profiles
from val_scout.schemas.enums import ErrorCode
from val_scout.schemas.errors import ErrorOut

if TYPE_CHECKING:
    from pathlib import Path

    from starlette.types import Scope

    from val_scout.core.settings import Settings

TITLE = "val-scout"
VERSION = "0.1.0"
CACHED = 64  # GET answers kept in memory; the app database is read-only while the app runs
WINDOW_S = 60.0  # the rate limit counts requests per client in this many seconds
MAX_CLIENTS = 10_000
DESCRIPTION = """\
Scouting answers for a VALORANT coach preparing for one opponent: where the team casts its \
utility most often, how often it holds an Operator and who holds it, how it bans and picks \
maps, the habits the record shows, how it compares with the next opponent, and \
a one-page sheet per series. Every number answers a prep question and carries its sample.

**One data path.** Every route reads the aggregate-only app database written by `val-scout \
export` (`backend/data/app.duckdb`), the same wherever the API runs; `val-scout serve` refuses to \
start without it. Answers carry no GRID ID or round and no event stream; positions are map cells \
(a count per cell). What the hosted app may hold: `docs/decisions.md`.

**Counts.** Every share is a `Share`: `count` of `total`, in the unit its field name gives \
(`maps`, `rounds`). Show `count/total` ("12/20 rounds") next to every number and grey the small \
ones. Which calls were tested on later games, and which only record the past: \
`/api/accuracy`; \
the calls that held up: `/api/teams/{team}/flags`.

**Windows.** `window` = `all`, a season year (`2025`) or an event slug; \
`/api/teams/{team}/filters` lists the valid ones with the team's maps. An unknown window is \
404. Windows, never day counts.

**Team features.** Players, veto, habits, overview, Operator, Operator timing, the utility map, \
spots and the matchup are precomputed by `val-scout export` (the map views need `map`, the \
matchup and the sheet `opponent`); the sheet puts stored answers on one page. Unset `window` is \
all games in scope for the Operator, its timing, the utility map and spots, and the meta window \
for the rest (all games when the meta window is result-only). Nothing stored for the request is \
404 `no_games_in_window`, `no_round_detail` \
when the team has games there but none with round detail (result-only data), or `not_recorded` \
when the data never recorded the feature (map vetoes).

**Units.** The team map views give cells: `cell = row * grid + col` on the 0..1 frame of the map's \
catalog minimap image (`frame` in the answer). A utility position is the \
caster's position at the cast, not where the utility landed. Times are seconds after the buy \
phase ended.

**Access.** With `VAL_SCOUT_PASSWORD` set, every route but `/api/health` sits behind HTTP \
Basic (any user name, the shared password; without it: 401). `VAL_SCOUT_CORS_ORIGINS` lists the \
allowed browser origins (unset: localhost, 127.0.0.1 and file:// pages). Each client is limited to \
`VAL_SCOUT_RATE_LIMIT` requests a minute (default 1200; over it: 429). `VAL_SCOUT_APP_DB` points \
the API at another app database.

**Errors.** Every 404, 422, 401 and 429 answers `{"code", "params"}`: a stable code and the \
values for its message; the client words it.

**Data licence.** Built on GRID esports data licensed for the Cloud9 x JetBrains hackathon \
only. The data is never published; the API serves aggregates only.

**Riot notice.** val-scout is not endorsed by Riot Games; VALORANT is a trademark of Riot \
Games, Inc. No Riot art, logos or icons are used: map images are from the public content catalog.
"""
TAGS = [
    {
        "name": "data",
        "description": "What there is: health, teams, maps, filter values, accuracy.",
    },
    {
        "name": "team",
        "description": "One team's answers, stored per window: players to the sheet.",
    },
]


ERRORS: dict[int | str, dict[str, Any]] = {404: {"model": ErrorOut}, 422: {"model": ErrorOut}}


def _base() -> FastAPI:
    app = FastAPI(
        title=TITLE,
        version=VERSION,
        description=DESCRIPTION,
        openapi_tags=TAGS,
        responses=ERRORS | GATES,
        separate_input_output_schemas=False,
        generate_unique_id_function=lambda route: route.name,
    )
    for router in routers():
        app.include_router(router)
    return app


# what the first request would read, read before the server takes requests; those tables live
# as long as the process, so the collector stops walking them: a full collection over them paused
# a request by 43-48 ms (measured 2026-12-13)
def warm(app: FastAPI) -> None:
    app.state.catalog.warm()
    gc.freeze()


# the routes read the app database only through dependencies, so the schema needs none
def contract() -> dict[str, Any]:
    return _base().openapi()


def _password_gate(app: FastAPI, password: str) -> None:
    expected = password.encode()

    @app.middleware("http")
    async def gate(request: Request, call_next: Next) -> Response:
        scheme, _, value = request.headers.get("authorization", "").partition(" ")
        given = b""
        if scheme.lower() == "basic":
            try:
                given = base64.b64decode(value).partition(b":")[2]
            except ValueError:
                given = b""
        # the host's healthcheck carries no password; health holds counts only
        if request.url.path == "/api/health" or secrets.compare_digest(given, expected):
            return await call_next(request)
        challenge = {"WWW-Authenticate": 'Basic realm="val-scout"'}
        return error_response(
            ErrorCode.unauthorized, status.HTTP_401_UNAUTHORIZED, headers=challenge
        )


# the proxy's header when the settings name one (the host overwrites it); generic forwarding
# headers are user-controlled
def _client(request: Request, header: str | None) -> str:
    named = request.headers.get(header, "").strip() if header else ""
    return named or (request.client.host if request.client else "")


# in-process, per instance (one replica serves the app)
def _rate_limit(app: FastAPI, rate: int, header: str | None) -> None:
    hits: OrderedDict[str, deque[float]] = OrderedDict()

    @app.middleware("http")
    async def limit(request: Request, call_next: Next) -> Response:
        now = time.monotonic()
        client = _client(request, header)
        recent = hits.get(client)
        if recent is None:
            if len(hits) >= MAX_CLIENTS:
                hits.popitem(last=False)
            recent = hits[client] = deque()
        else:
            hits.move_to_end(client)
        while recent and now - recent[0] > WINDOW_S:
            recent.popleft()
        if len(recent) >= rate:
            return error_response(ErrorCode.rate_limited, status.HTTP_429_TOO_MANY_REQUESTS)
        recent.append(now)
        return await call_next(request)


# file:// pages send the origin "null": allowed with the local pages, only while no origin is listed
def _cors(app: FastAPI, origins: tuple[str, ...]) -> None:
    local = r"^(null|https?://(localhost|127\.0\.0\.1)(:\d+)?)$"
    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(origins),
        allow_origin_regex=None if origins else local,
        allow_methods=["GET"],
        allow_headers=["Authorization"],
    )


def create_app(settings: Settings) -> FastAPI:
    engine = connect(settings.app_db, read_only=True)
    catalog = Catalog(engine, Profiles(settings.logos_dir))
    catalog.check_export_version()
    app = _base()
    app.state.settings = settings
    app.state.catalog = catalog
    app.state.answers = AnswerDao(engine)
    app.middleware("http")(AnswerCache(CACHED))
    if settings.password:
        _password_gate(app, settings.password)
    # added after the gate, so it runs before it: a client without the password is limited too
    _rate_limit(app, settings.rate_limit, settings.client_ip_header)
    # after the cache, so the cache keeps plain bodies and each client gets its own encoding
    app.add_middleware(GZipMiddleware, minimum_size=2048)
    # outermost: a browser's preflight is answered before the password gate asks for credentials
    _cors(app, settings.cors_origins)

    install_handlers(app)
    if settings.logos_dir.is_dir():
        app.mount(LOGOS_URL, StaticFiles(directory=settings.logos_dir), name="logos")
    _web(app, settings.web_dir)
    return app


class _AppPages(StaticFiles):
    """The built app; a deep link such as /teams/x/draft is a route of the app, not a file, so it
    gets index.html with 200. Unknown /api paths and missing files (a name with a dot) stay 404."""

    async def get_response(self, path: str, scope: Scope) -> Response:
        try:
            return await super().get_response(path, scope)
        except HTTPException as e:
            page = path.rsplit("/", 1)[-1]
            if e.status_code != status.HTTP_404_NOT_FOUND or path.startswith("api") or "." in page:
                raise
            return await super().get_response("index.html", scope)


# mounted last, so every /api route keeps priority
def _web(app: FastAPI, web: Path | None) -> None:
    if web:
        app.mount("/", _AppPages(directory=web, html=True), name="web")
