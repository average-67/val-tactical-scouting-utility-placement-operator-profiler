# GRID's Riot Games Open Access API: GraphQL over HTTPS with a personal key (`x-api-key`).
# The key never leaves this module: no log line, error or file carries it (terms 3.3).

import json
import logging
import time
import urllib.error
import urllib.request
from dataclasses import dataclass, field
from typing import TYPE_CHECKING, Any

from val_scout.core.settings import OPEN_ACCESS_KEY_VARS

if TYPE_CHECKING:
    from collections.abc import Callable

    from val_scout.core.settings import Settings

type Json = dict[str, Any]

log = logging.getLogger("val_scout")

CENTRAL = "https://api-op.grid.gg/central-data/graphql"
STATE = "https://api-op.grid.gg/live-data-feed/series-state/graphql"
# each developer's own key, one per app (one account per person, terms 2.5): an app downloads
# its own game only, under its own key's limits

REGISTER = "https://riot.grid.gg/register"
# requests a minute, under GRID's limits (Central Data 20, Series State 180)
PER_MINUTE = {CENTRAL: 15, STATE: 150}
RETRIES = 8
THROTTLE_WAIT_S = 65  # a refused request waits out GRID's one-minute window
RETRY_CODES = frozenset({429, 500, 502, 503, 504})
DEPTH = 8  # nesting levels a generated selection reaches: a VALORANT round is at about 5

INTROSPECT = """
query {
  __schema {
    queryType { name }
    types {
      name kind
      fields { name args { type { kind } } type { ...T } }
      possibleTypes { name }
    }
  }
}
fragment T on __Type { kind name ofType { kind name ofType { kind name ofType { kind name } } } }
"""


class OpenAccessError(RuntimeError):
    def __init__(self, message: str, *, denied: bool = False, rejected: bool = False) -> None:
        super().__init__(message)
        self.denied = denied  # PERMISSION_DENIED: the key may not read this field or series
        # GRID answered with errors only, e.g. a field outside the series' data model version
        self.rejected = rejected


def _named(t: Json) -> tuple[str, str]:
    while t.get("ofType"):
        t = t["ofType"]
    return t["name"], t["kind"]


# GRID answers an exceeded limit with HTTP 200 and an error, not with HTTP 429
def _throttled(errors: list[Json] | None) -> bool:
    return any(
        "rate limit" in (e.get("message") or "").lower()
        or (e.get("extensions") or {}).get("errorDetail")
        in {"TOO_MANY_REQUESTS", "ENHANCE_YOUR_CALM"}
        for e in errors or []
    )


def _denied(errors: list[Json] | None) -> bool:
    return any(
        (e.get("extensions") or {}).get("errorType") == "PERMISSION_DENIED" for e in errors or []
    )


@dataclass(frozen=True, slots=True)
class Part:
    head: str  # a field name or `... on Type`
    inner: str | None  # the type under it; None for a scalar
    depth: int  # levels left under it

    def render(self, sub: str) -> str:
        return self.head if self.inner is None else f"{self.head} {{ {sub} }}"


# the implementations of an interface that a title's data uses: its own (`...Lol`) and GRID's
# defaults. The other titles' fields would make a query too long for GRID (15,000 tokens).
IMPLEMENTATIONS = {"lol": "Lol", "val": "Valorant"}


@dataclass(frozen=True, slots=True)
class Schema:
    types: dict[str, Json]
    root: str
    title: str | None = None  # a key of IMPLEMENTATIONS; None keeps every implementation

    @classmethod
    def of(cls, introspection: Json, title: str | None = None) -> Schema:
        s = introspection["__schema"]
        return cls({t["name"]: t for t in s["types"]}, s["queryType"]["name"], title)

    def _kept(self, implementation: str) -> bool:
        return (
            self.title is None
            or implementation.endswith(IMPLEMENTATIONS[self.title])
            or "Default" in implementation
        )

    # the type a field of `owner` returns (the query root by default)
    def child(self, field_name: str, owner: str | None = None) -> str:
        for f in self.types[owner or self.root]["fields"] or []:
            if f["name"] == field_name:
                return _named(f["type"])[0]
        msg = f"the API has no field {field_name} on {owner or self.root}"
        raise OpenAccessError(msg)

    # Every field a request can take without arguments, `depth` levels deep: the whole record,
    # whatever GRID adds later. An interface also selects each implementation's own fields.
    def parts(self, name: str, depth: int = DEPTH) -> list[Part]:
        t = self.types[name]
        out = [Part("__typename", None, 0)] if t.get("possibleTypes") else []
        for f in t.get("fields") or []:
            if any(a["type"]["kind"] == "NON_NULL" for a in f["args"]):
                continue
            inner, kind = _named(f["type"])
            if kind in {"SCALAR", "ENUM"}:
                out.append(Part(f["name"], None, 0))
            elif depth > 1:
                out.append(Part(f["name"], inner, depth - 1))
        out += [
            Part(f"... on {p['name']}", p["name"], depth)
            for p in t.get("possibleTypes") or []
            if self._kept(p["name"])
        ]
        return out

    def selection(self, name: str, depth: int = DEPTH) -> str:
        texts = []
        for p in self.parts(name, depth):
            if p.inner is None:
                texts.append(p.head)
            elif sub := self.selection(p.inner, p.depth):
                texts.append(p.render(sub))
        return " ".join(texts)


@dataclass
class Client:
    key: str = field(repr=False)
    last: dict[str, float] = field(default_factory=dict)

    @classmethod
    def from_settings(cls, title: str, settings: Settings) -> Client:
        key = settings.open_access_keys.get(title)
        if not key:
            var = OPEN_ACCESS_KEY_VARS[title]
            msg = f"{var} is not set: register at {REGISTER} and export your own key"
            raise OpenAccessError(msg)
        return cls(key)

    def ask(self, url: str, text: str) -> Json:
        body = json.dumps({"query": text}).encode()
        headers = {"Content-Type": "application/json", "x-api-key": self.key}
        for attempt in range(RETRIES):
            self._wait(url)
            request = urllib.request.Request(url, body, headers)  # noqa: S310 (fixed https URLs)
            try:
                with urllib.request.urlopen(request, timeout=60) as r:  # noqa: S310
                    out: Json = json.load(r)
            except urllib.error.HTTPError as e:
                if e.code == 403:  # noqa: PLR2004
                    msg = f"{url}: HTTP 403"
                    raise OpenAccessError(msg, denied=True) from None
                if e.code not in RETRY_CODES or attempt == RETRIES - 1:
                    msg = f"{url}: HTTP {e.code}"
                    raise OpenAccessError(msg) from None
            except (urllib.error.URLError, TimeoutError) as e:
                if attempt == RETRIES - 1:
                    msg = f"{url}: {e}"
                    raise OpenAccessError(msg) from None
            else:
                if _throttled(out.get("errors")) and attempt < RETRIES - 1:
                    log.info("rate limit reached: waiting %d s", THROTTLE_WAIT_S)
                    time.sleep(THROTTLE_WAIT_S)
                    continue
                if out.get("errors") and not any((out.get("data") or {}).values()):
                    msg = f"{url}: {out['errors'][0].get('message')}"
                    raise OpenAccessError(msg, denied=_denied(out["errors"]), rejected=True)
                return out
            time.sleep(min(5 * 2**attempt, THROTTLE_WAIT_S))
        msg = f"{url}: no answer after {RETRIES} tries"
        raise OpenAccessError(msg)

    def allows(self, url: str, text: str) -> bool:
        try:
            return not _denied(self.ask(url, text).get("errors"))
        except OpenAccessError as e:
            if e.denied or e.rejected:
                return False
            raise

    # The selection of `name` without the fields this key may not read, or that the data model
    # version does not have: GRID refuses a whole query for one such field. Tries the whole
    # first, then field by field.
    def allowed(
        self, url: str, wrap: Callable[[str], str], schema: Schema, name: str, depth: int = DEPTH
    ) -> str:
        full = schema.selection(name, depth)
        if not full or self.allows(url, wrap(full)):
            return full
        kept = []
        for p in schema.parts(name, depth):
            if p.inner is None:
                sub = ""
            elif not (sub := schema.selection(p.inner, p.depth)):
                continue
            if self.allows(url, wrap(p.render(sub))):
                kept.append(p.render(sub))
            elif (
                p.inner is not None
                # a field the data model lacks: one check, not one per field under it
                and self.allows(url, wrap(p.render("__typename")))
                and (
                    part := self.allowed(
                        url, lambda s, h=p.head: wrap(f"{h} {{ {s} }}"), schema, p.inner, p.depth
                    )
                )
            ):
                kept.append(p.render(part))
            else:
                log.info(
                    "left out (closed to this key or not in this data model): %s.%s", name, p.head
                )
        return " ".join(kept)

    # GRID's id of a title, found by its short name (`lol`, `val`)
    def title_id(self, short: str) -> str:
        titles = self.ask(CENTRAL, "query { titles { id nameShortened } }")["data"]["titles"]
        for t in titles:
            if t["nameShortened"] == short:
                return str(t["id"])
        msg = f"no title {short}: {', '.join(t['nameShortened'] for t in titles)}"
        raise OpenAccessError(msg)

    def schema(self, url: str) -> Json:
        return self.ask(url, INTROSPECT)["data"]

    def _wait(self, url: str) -> None:
        gap = 60 / PER_MINUTE[url]
        time.sleep(max(0.0, self.last.get(url, -gap) + gap - time.monotonic()))
        self.last[url] = time.monotonic()
