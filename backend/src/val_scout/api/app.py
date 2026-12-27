import gc
from pathlib import PurePath
from typing import TYPE_CHECKING, Any

from fastapi import FastAPI, Response, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.staticfiles import StaticFiles
from starlette.exceptions import HTTPException

from val_scout.api.about import DESCRIPTION, TAGS
from val_scout.api.cache import AnswerCache
from val_scout.api.errors import install_handlers
from val_scout.api.guard import Guard
from val_scout.api.responses import GATES
from val_scout.api.routes import routers
from val_scout.core.game import CACHED, NAME
from val_scout.dao.answers import AnswerDao
from val_scout.dao.catalog import Catalog
from val_scout.dao.engine import connect
from val_scout.dao.profiles import LOGOS_URL, Profiles
from val_scout.schemas.errors import ErrorOut

if TYPE_CHECKING:
    from pathlib import Path

    from starlette.types import Scope

    from val_scout.core.settings import Settings


VERSION = "0.1.0"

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


# file:// pages send the origin "null": allowed with the local pages, only while no origin is
# listed and no password is set (a hosted app is one origin)
def _cors(app: FastAPI, origins: tuple[str, ...], *, local_pages: bool) -> None:
    local = r"^(null|https?://(localhost|127\.0\.0\.1)(:\d+)?)$"
    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(origins),
        allow_origin_regex=local if local_pages and not origins else None,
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
    Guard(settings).install(app)

    # after the cache, so the cache keeps plain bodies and each client gets its own encoding
    app.add_middleware(GZipMiddleware, minimum_size=2048)
    # outermost: a browser's preflight is answered before the password gate asks for credentials
    _cors(app, settings.cors_origins, local_pages=settings.password is None)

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
            response = await super().get_response(path, scope)
        except HTTPException as e:
            page = path.rsplit("/", 1)[-1]
            if e.status_code != status.HTTP_404_NOT_FOUND or path.startswith("api") or "." in page:
                raise
            return await super().get_response("index.html", scope)
        if PurePath(path).parts[:1] == ("assets",):  # the build puts a hash in these names
            response.headers["Cache-Control"] = "private, max-age=31536000, immutable"
        return response


# mounted last, so every /api route keeps priority
def _web(app: FastAPI, web: Path | None) -> None:
    if web:
        app.mount("/", _AppPages(directory=web, html=True), name="web")
