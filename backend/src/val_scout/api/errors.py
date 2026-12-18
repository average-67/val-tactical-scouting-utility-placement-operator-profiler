from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.routing import Match

from val_scout.core.errors import CLIP, ApiError
from val_scout.schemas.enums import ErrorCode
from val_scout.schemas.errors import ErrorOut


def error_response(
    code: ErrorCode,
    status: int,
    params: dict[str, str | int] | None = None,
    headers: dict[str, str] | None = None,
) -> JSONResponse:
    body = ErrorOut(code=code, params=params or {}).model_dump(mode="json")
    return JSONResponse(body, status, headers=headers)


def install_handlers(app: FastAPI) -> None:
    @app.exception_handler(ApiError)
    def api_error(_: Request, exc: ApiError) -> JSONResponse:
        return error_response(exc.code, exc.status, exc.params)

    # unknown /api paths answer JSON too, not the web app's plain 404 (the app mounts after this);
    # a known path with another method is a 405
    @app.api_route(
        "/api/{path:path}",
        methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        include_in_schema=False,
    )
    def unknown(request: Request) -> JSONResponse:
        path = request.url.path
        for route in request.app.router.routes:
            if route.matches(request.scope)[0] == Match.PARTIAL:
                params = {"method": request.method, "path": path[:CLIP]}
                return error_response(ErrorCode.method_not_allowed, 405, params)
        return error_response(ErrorCode.not_found, 404, {"path": path[:CLIP]})

    # location and type only: never the input or its context
    @app.exception_handler(RequestValidationError)
    def invalid(_: Request, exc: RequestValidationError) -> JSONResponse:
        first = exc.errors()[0]
        field = ".".join(str(p) for p in first["loc"])[:CLIP]
        return error_response(
            ErrorCode.invalid_request, 422, {"field": field, "reason": first["type"]}
        )
