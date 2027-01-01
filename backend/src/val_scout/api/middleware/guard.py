import time
from collections import OrderedDict, deque
from typing import TYPE_CHECKING

from starlette import status

from val_scout.api.middleware.errors import error_response
from val_scout.core.game import REPLAYS
from val_scout.schemas.enums import ErrorCode

if TYPE_CHECKING:
    from fastapi import FastAPI, Request, Response

    from val_scout.api.middleware.cache import Next
    from val_scout.core.settings import Settings

WINDOW_S = 60.0
MAX_CLIENTS = 10_000
REPLAY = "/matches/"
HEADERS = {
    "Content-Security-Policy": "frame-ancestors 'none'; base-uri 'self'; object-src 'none'",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Strict-Transport-Security": "max-age=31536000",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
}


class Recent:
    def __init__(self, limit: int) -> None:
        self.limit = limit
        self._times: OrderedDict[str, deque[float]] = OrderedDict()

    def full(self, client: str) -> bool:
        now = time.monotonic()
        while self._times and now - next(iter(self._times.values()))[-1] > WINDOW_S:
            self._times.popitem(last=False)
        times = self._times.get(client)
        if times is None or now - times[-1] > WINDOW_S:
            self._times.pop(client, None)
            return False
        self._times.move_to_end(client)
        while now - times[0] > WINDOW_S:
            times.popleft()
        return len(times) >= self.limit

    def add(self, client: str) -> None:
        if client not in self._times and len(self._times) >= MAX_CLIENTS:
            self._times.popitem(last=False)
        self._times.setdefault(client, deque()).append(time.monotonic())


class Guard:
    def __init__(self, settings: Settings) -> None:
        self.header = settings.client_ip_header
        self.requests = Recent(settings.rate_limit)
        self.replays = Recent(REPLAYS)

    def install(self, app: FastAPI) -> None:
        app.middleware("http")(self)

    async def __call__(self, request: Request, call_next: Next) -> Response:
        response = self._refusal(request) or await call_next(request)
        response.headers.update(HEADERS)
        return response

    def _refusal(self, request: Request) -> Response | None:
        path = request.url.path
        if not path.startswith("/api/"):
            return None
        counted = [self.requests, self.replays] if REPLAY in path else [self.requests]
        client = self._client(request)
        if any(recent.full(client) for recent in counted):
            return error_response(ErrorCode.rate_limited, status.HTTP_429_TOO_MANY_REQUESTS)
        for recent in counted:
            recent.add(client)
        return None

    def _client(self, request: Request) -> str:
        named = request.headers.get(self.header, "").strip() if self.header else ""
        return named or (request.client.host if request.client else "")
