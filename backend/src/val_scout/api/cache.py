from typing import TYPE_CHECKING, cast

from fastapi import Request, Response, status
from starlette.routing import compile_path

from val_scout.api.deps import FILTER_NAMES

if TYPE_CHECKING:
    from collections.abc import Awaitable, Callable
    from re import Pattern

    from fastapi.responses import StreamingResponse

type Next = Callable[[Request], Awaitable[Response]]


class AnswerCache:
    def __init__(self, size: int) -> None:
        self.size = size
        self.gets: list[tuple[Pattern[str], frozenset[str]]] | None = None

    def _read(self, request: Request) -> frozenset[str] | None:
        if self.gets is None:
            self.gets = [
                (
                    compile_path(path)[0],
                    frozenset(
                        p["name"] for p in ops["get"].get("parameters", []) if p["in"] == "query"
                    ),
                )
                for path, ops in request.app.openapi()["paths"].items()
                if "get" in ops
            ]
        return next((names for regex, names in self.gets if regex.match(request.url.path)), None)

    async def __call__(self, request: Request, call_next: Next) -> Response:
        if request.method != "GET" or not request.url.path.startswith("/api/"):
            return await call_next(request)
        read = self._read(request)
        if read is None or not read.issuperset(FILTER_NAMES & request.query_params.keys()):
            return await call_next(request)
        pairs = sorted(
            ((k, v) for k, v in request.query_params.multi_items() if k in read),
            key=lambda p: p[0],
        )
        key = f"{request.url.path}?{pairs}"
        bodies = request.app.state.live.current.bodies
        if key in bodies:
            body, media = bodies[key] = bodies.pop(key)
            return Response(body, media_type=media)
        response = await call_next(request)
        media = response.headers.get("content-type", "")
        if response.status_code != status.HTTP_200_OK or "json" not in media:
            return response
        chunks = [chunk async for chunk in cast("StreamingResponse", response).body_iterator]
        body = b"".join(c.encode() if isinstance(c, str) else bytes(c) for c in chunks)
        if len(bodies) >= self.size:
            bodies.pop(next(iter(bodies)))
        bodies[key] = (body, media)
        return Response(body, media_type=media)
