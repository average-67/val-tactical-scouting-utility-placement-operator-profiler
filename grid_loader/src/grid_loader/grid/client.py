import http.client
import json
import logging
import os
import time
import urllib.error
import urllib.request
from dataclasses import dataclass, field
from typing import TYPE_CHECKING, Self

if TYPE_CHECKING:
    from grid_loader.read.models import Json

log = logging.getLogger("grid_loader")

KEY = "VAL_SCOUT_KEY"
REGISTER = "https://riot.grid.gg/register"
CENTRAL = "https://api-op.grid.gg/central-data/graphql"
STATE = "https://api-op.grid.gg/live-data-feed/series-state/graphql"
PER_MINUTE = {CENTRAL: 15, STATE: 150}
TRIES = 8
LONGEST_WAIT = 65
FORBIDDEN = 403
WORTH_RETRYING = frozenset({429, 500, 502, 503, 504})
TOO_MANY = frozenset({"TOO_MANY_REQUESTS", "ENHANCE_YOUR_CALM"})


class GridError(RuntimeError):
    def __init__(self, message: str, *, is_denied: bool = False, is_rejected: bool = False) -> None:
        super().__init__(message)
        self.is_denied = is_denied
        self.is_rejected = is_rejected


@dataclass
class Client:
    key: str = field(repr=False)
    asked_at: dict[str, float] = field(default_factory=dict)

    @classmethod
    def from_env(cls) -> Self:
        if key := os.environ.get(KEY):
            return cls(key)
        msg = f"{KEY} is not set: register at {REGISTER} and export your own key"
        raise GridError(msg)

    def ask(self, url: str, query: str) -> Json:
        body = json.dumps({"query": query}).encode()
        headers = {"Content-Type": "application/json", "x-api-key": self.key}
        request = urllib.request.Request(url, body, headers)
        problem = ""
        for attempt in range(TRIES):
            self._wait_for_turn(url)
            try:
                with urllib.request.urlopen(request, timeout=60) as response:
                    answer: Json = json.load(response)
            except urllib.error.HTTPError as e:
                problem = f"HTTP {e.code}"
                if e.code not in WORTH_RETRYING:
                    msg = f"{url}: {problem}"
                    raise GridError(msg, is_denied=e.code == FORBIDDEN) from None
            except (OSError, http.client.HTTPException, json.JSONDecodeError) as e:
                problem = str(e) or type(e).__name__
            else:
                errors = answer.get("errors") or []
                if not is_throttled(errors):
                    return _checked(url, answer)
                problem = "rate limit"
                log.info("rate limit reached: waiting %d s", LONGEST_WAIT)
                time.sleep(LONGEST_WAIT)
                continue
            time.sleep(min(5 * 2**attempt, LONGEST_WAIT))
        msg = f"{url}: {problem}, after {TRIES} tries"
        raise GridError(msg)

    def allows(self, url: str, query: str) -> bool:
        try:
            return not has_denial(self.ask(url, query).get("errors") or [])
        except GridError as e:
            if e.is_denied or e.is_rejected:
                return False
            raise

    def _wait_for_turn(self, url: str) -> None:
        gap = 60 / PER_MINUTE[url]
        time.sleep(max(0.0, self.asked_at.get(url, -gap) + gap - time.monotonic()))
        self.asked_at[url] = time.monotonic()


def is_throttled(errors: list[Json]) -> bool:
    return any(
        "rate limit" in (e.get("message") or "").lower()
        or (e.get("extensions") or {}).get("errorDetail") in TOO_MANY
        for e in errors
    )


def has_denial(errors: list[Json]) -> bool:
    return any((e.get("extensions") or {}).get("errorType") == "PERMISSION_DENIED" for e in errors)


def _checked(url: str, answer: Json) -> Json:
    errors = answer.get("errors")
    if errors and not any((answer.get("data") or {}).values()):
        msg = f"{url}: {errors[0].get('message')}"
        raise GridError(msg, is_denied=has_denial(errors), is_rejected=True)
    return answer
