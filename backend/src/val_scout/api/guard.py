import base64
import secrets
import time
from collections import OrderedDict, deque
from typing import TYPE_CHECKING

from starlette import status

from val_scout.api.errors import error_response
from val_scout.core.game import NAME
from val_scout.schemas.enums import ErrorCode

if TYPE_CHECKING:
    from fastapi import FastAPI, Request, Response

    from val_scout.api.cache import Next
    from val_scout.core.settings import Settings

WINDOW_S = 60.0  # requests and wrong passwords are counted over this many seconds
MAX_CLIENTS = 10_000
WRONG_PASSWORDS = 10  # a client in one window; then even the right one waits
HEADERS = {
    "Content-Security-Policy": "frame-ancestors 'none'; base-uri 'self'; object-src 'none'",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Strict-Transport-Security": "max-age=31536000",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
}


class Recent:
    """What each client did in the last window; in-process, because one replica serves the app."""

    def __init__(self, limit: int) -> None:
        self.limit = limit
        self._times: OrderedDict[str, deque[float]] = OrderedDict()

    def full(self, client: str) -> bool:
        now = time.monotonic()
        # the longest silent client comes first: the privacy page says an address goes after 60 s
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
    """Who may ask and how often: the shared password, the two limits, the security headers."""

    def __init__(self, settings: Settings) -> None:
        self.password = settings.password.encode() if settings.password else None
        self.header = settings.client_ip_header
        self.requests = Recent(settings.rate_limit)
        self.wrong = Recent(WRONG_PASSWORDS)

    def install(self, app: FastAPI) -> None:
        app.middleware("http")(self)

    async def __call__(self, request: Request, call_next: Next) -> Response:
        response = self._refusal(request) or await call_next(request)
        response.headers.update(HEADERS)
        return response

    # only /api counts: one page also loads some 40 files, and an office shares one address
    def _refusal(self, request: Request) -> Response | None:
        client = self._client(request)
        if request.url.path.startswith("/api/"):
            if self.requests.full(client):
                return self._too_many()
            self.requests.add(client)
        # the host's healthcheck carries no password; health holds counts only
        if self.password is None or request.url.path == "/api/health":
            return None
        if self.wrong.full(client):
            return self._too_many()
        given = self._given(request)
        if given is not None and secrets.compare_digest(given, self.password):
            return None
        if given is not None:
            self.wrong.add(client)
        challenge = {"WWW-Authenticate": f'Basic realm="{NAME}"'}
        return error_response(
            ErrorCode.unauthorized, status.HTTP_401_UNAUTHORIZED, headers=challenge
        )

    @staticmethod
    def _too_many() -> Response:
        return error_response(ErrorCode.rate_limited, status.HTTP_429_TOO_MANY_REQUESTS)

    @staticmethod
    def _given(request: Request) -> bytes | None:
        scheme, _, value = request.headers.get("authorization", "").partition(" ")
        if not scheme:
            return None
        try:
            return base64.b64decode(value).partition(b":")[2] if scheme.lower() == "basic" else b""
        except ValueError:
            return b""

    # only the proxy's header named in settings: generic forwarding headers are user-controlled
    def _client(self, request: Request) -> str:
        named = request.headers.get(self.header, "").strip() if self.header else ""
        return named or (request.client.host if request.client else "")
