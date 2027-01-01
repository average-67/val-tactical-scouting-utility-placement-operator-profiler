import hashlib
import itertools
import json
import time
from dataclasses import dataclass, field
from typing import TYPE_CHECKING

from grid_loader.grid.client import STATE, GridError
from grid_loader.grid.schema import DEPTH, QUESTION, Schema, allowed

if TYPE_CHECKING:
    from collections.abc import Iterator

    from grid_loader.grid.client import Client
    from grid_loader.read.models import Json

PROBES = 30
SAME_MATCH_GAP = 11


@dataclass(slots=True)
class States:
    client: Client
    fields: dict[str, str]
    started: list[str]
    schema: Schema = field(init=False)
    digest: str = field(init=False)
    versions: dict[str, str | None] = field(default_factory=dict)
    newest: str | None = field(init=False, default=None)

    def __post_init__(self) -> None:
        answer = self.client.ask(STATE, QUESTION)["data"]
        text = json.dumps(answer, sort_keys=True).encode()
        self.schema, self.digest = Schema.of(answer), hashlib.sha256(text).hexdigest()[:16]
        try:
            self.newest = self._fields_of(self.started[-1])
        except GridError:
            self.newest = None

    def read(self, match: str) -> Json:
        if self.newest is not None:
            try:
                return self.client.ask(STATE, _query(match, self.newest))
            except GridError as e:
                if e.is_denied or not e.is_rejected:
                    raise
        return self.client.ask(STATE, _query(match, self._fields_of(match)))

    def _fields_of(self, match: str) -> str:
        version = self._version(match)
        if version is None:
            msg = "GRID has no state of this match"
            raise GridError(msg)
        name = f"state-v{version}.{self.digest}.selection"
        if name not in self.fields:
            probes = _in_turn(self._probes(match, version))
            self.fields[name] = allowed(
                self.client,
                STATE,
                lambda fields: _query(next(probes), fields),
                self.schema,
                self.schema.type_of("seriesState"),
                DEPTH,
            )
        return self.fields[name]

    def _version(self, match: str) -> str | None:
        if match not in self.versions:
            try:
                answer = self.client.ask(STATE, _query(match, "version"))
            except GridError:
                self.versions[match] = None
            else:
                state = (answer.get("data") or {}).get("seriesState") or {}
                self.versions[match] = str(state["version"]) if state.get("version") else None
        return self.versions[match]

    def _probes(self, match: str, version: str) -> list[str]:
        at = self.started.index(match) if match in self.started else len(self.started)
        near = sorted(range(len(self.started)), key=lambda i: abs(i - at))[: PROBES * 3]
        same = [self.started[i] for i in near if self._version(self.started[i]) == version]
        return [match, *[other for other in same if other != match][: PROBES - 1]]


def _query(match: str, fields: str) -> str:
    return f"query {{ seriesState(id: {json.dumps(match)}) {{ {fields} }} }}"


def _in_turn(matches: list[str]) -> Iterator[str]:
    asked_at: dict[str, float] = {}
    for match in itertools.cycle(matches):
        due = asked_at.get(match, -SAME_MATCH_GAP) + SAME_MATCH_GAP
        time.sleep(max(0.0, due - time.monotonic()))
        asked_at[match] = time.monotonic()
        yield match
