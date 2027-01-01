import json
import re
from dataclasses import dataclass, field
from datetime import datetime
from typing import TYPE_CHECKING

from grid_loader.grid.client import CENTRAL, Client, GridError
from grid_loader.settings import TITLE

if TYPE_CHECKING:
    from fake_files import FakeMatch, Json


def _type(kind: str, name: str | None = None, of: Json | None = None) -> Json:
    return {"kind": kind, "name": name, "ofType": of}


def _field(name: str, kind: Json, *, needs_argument: bool = False) -> Json:
    return {
        "name": name,
        "args": [{"type": {"kind": "NON_NULL"}}] if needs_argument else [],
        "type": kind,
    }


TEXT = _type("SCALAR", "String")
GAME = _type("INTERFACE", "Game")
SCHEMA: Json = {
    "__schema": {
        "queryType": {"name": "Query"},
        "types": [
            {
                "name": "Query",
                "kind": "OBJECT",
                "fields": [
                    _field("seriesState", _type("OBJECT", "SeriesState"), needs_argument=True)
                ],
            },
            {
                "name": "SeriesState",
                "kind": "OBJECT",
                "fields": [
                    _field("id", TEXT),
                    _field("finished", TEXT),
                    _field("games", _type("LIST", None, GAME)),
                    _field("byName", TEXT, needs_argument=True),
                ],
            },
            {
                "name": "Game",
                "kind": "INTERFACE",
                "fields": [_field("id", TEXT), _field("next", GAME)],
                "possibleTypes": [{"name": "GameValorant"}, {"name": "GameLol"}],
            },
            {
                "name": "GameValorant",
                "kind": "OBJECT",
                "fields": [_field("id", TEXT), _field("spike", TEXT)],
            },
            {"name": "GameLol", "kind": "OBJECT", "fields": [_field("dragons", TEXT)]},
            {"name": "String", "kind": "SCALAR", "fields": None},
        ],
    }
}


@dataclass
class FakeGrid(Client):
    key: str = "test-key"
    matches: list[FakeMatch] = field(default_factory=list)
    closed: frozenset[str] = frozenset()
    silent: frozenset[str] = frozenset()
    downloaded: list[str] = field(default_factory=list)

    def ask(self, url: str, query: str) -> Json:
        if url == CENTRAL:
            return {"data": self._central(query)}
        if "__schema" in query:
            return {"data": SCHEMA}
        return {"data": {"seriesState": self._state(query)}}

    def _state(self, query: str) -> Json | None:
        found = {m.grid_id: m for m in self.matches}.get(query.split('"')[1])
        if "{ version }" in query:
            return {"version": "3.40"} if found else None
        if found is None or found.grid_id in self.silent:
            msg = "no answer"
            raise GridError(msg)
        self.downloaded.append(found.grid_id)
        return found.state()

    def _central(self, query: str) -> Json:
        if "titles {" in query:
            return {"titles": [{"id": "3", "nameShortened": TITLE}]}
        if one := re.search(r'series\(id: "(.+?)"\)', query):
            return {"series": next((m.listed() for m in self.matches if m.grid_id == one[1]), None)}
        rows = self._filtered(query)
        after = re.search(r'after: "(\d+)"', query)
        start = int(after[1]) if after else 0
        first = int(re.findall(r"first: (\d+)", query)[0])
        page = rows[start : start + first]
        if "tournament" in query and self.closed & {node["id"] for node in page}:
            msg = "forbidden"
            raise GridError(msg, is_denied=True)
        info = {"hasNextPage": start + first < len(rows), "endCursor": str(start + len(page))}
        return {"allSeries": {"pageInfo": info, "edges": [{"node": node} for node in page]}}

    def _filtered(self, query: str) -> list[Json]:
        teams = set(json.loads(re.findall(r"teamIds: {in: (\[.*?\])}", query)[0]))
        name, since = re.findall(r'(updatedAt|startTimeScheduled): {gte: "(.*?)"}', query)[0]
        nodes = [m.listed() for m in self.matches if teams & {m.blue.grid_id, m.red.grid_id}]
        at = datetime.fromisoformat(since)
        found = [node for node in nodes if datetime.fromisoformat(node[name]) >= at]
        return sorted(found, key=lambda node: node["startTimeScheduled"])
