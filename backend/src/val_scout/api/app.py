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

from val_scout.api.about import DESCRIPTION, TAGS
from val_scout.api.cache import AnswerCache, Next
from val_scout.api.errors import error_response, install_handlers
from val_scout.api.responses import GATES
from val_scout.api.routes import routers
from val_scout.core.game import CACHED, NAME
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


VERSION = "0.1.0"
WINDOW_S = 60.0  # the rate limit counts requests per client in this many seconds
MAX_CLIENTS = 10_000

ERRORS: dict[int | str, dict[str, Any]] = {404: {"model": ErrorOut}, 422: {"model": ErrorOut}}


def _base() -> FastAPI:
    app = FastAPI(
        title=NAME,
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


# read what the first request would, then freeze those long-lived tables: a full garbage
# collection over them paused a request by 43-48 ms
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
        challenge = {"WWW-Authenticate": f'Basic realm="{NAME}"'}
        return error_response(
            ErrorCode.unauthorized, status.HTTP_401_UNAUTHORIZED, headers=challenge
        )


# only the proxy's header named in settings: generic forwarding headers are user-controlled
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
