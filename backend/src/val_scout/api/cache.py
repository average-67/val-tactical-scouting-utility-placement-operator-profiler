from typing import TYPE_CHECKING, cast

from fastapi import Request, Response, status
from starlette.routing import compile_path

if TYPE_CHECKING:
    from collections.abc import Awaitable, Callable
    from re import Pattern

    from fastapi.responses import StreamingResponse

type Next = Callable[[Request], Awaitable[Response]]


# GET answers of /api/ kept in memory, least recently used out first; the app database is
# read-only while the app runs, so an answer never goes stale. The key is the path and the sorted
# query pairs the matched route reads: a parameter the route ignores gives no new entry, and a
# request no route answers is never kept. The same text in the League of Legends app apart from
# the package name: change both together.
class AnswerCache:
    def __init__(self, size: int) -> None:
        self.size = size
        self.answers: dict[str, tuple[bytes, str]] = {}
        self.gets: list[tuple[Pattern[str], frozenset[str]]] | None = None

    # the query parameters the GET route behind `request` declares, from the app's own OpenAPI
    # schema; None when no route does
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
        if read is None:
            return await call_next(request)
        pairs = sorted((k, v) for k, v in request.query_params.multi_items() if k in read)
        key = f"{request.url.path}?{pairs}"
        if key in self.answers:
            self.answers[key] = self.answers.pop(key)  # most recent last
            body, media = self.answers[key]
            return Response(body, media_type=media)
        response = await call_next(request)
        media = response.headers.get("content-type", "")
        if response.status_code != status.HTTP_200_OK or "json" not in media:
            return response
        # call_next answers with a streaming response
        chunks = [chunk async for chunk in cast("StreamingResponse", response).body_iterator]
        body = b"".join(c.encode() if isinstance(c, str) else bytes(c) for c in chunks)
        if len(self.answers) >= self.size:
            self.answers.pop(next(iter(self.answers)))
        self.answers[key] = (body, media)
        return Response(body, media_type=media)
