import json
import logging
from dataclasses import dataclass
from typing import TYPE_CHECKING

from grid_loader.grid.client import CENTRAL, GridError
from grid_loader.settings import TITLE

if TYPE_CHECKING:
    from collections.abc import Iterable, Iterator
    from datetime import datetime

    from grid_loader.grid.client import Client
    from grid_loader.read.models import Json

log = logging.getLogger("grid_loader")

PAGE = 50
FIELDS = (
    "id startTimeScheduled updatedAt format { name } tournament { name } "
    "teams { baseInfo { id name } }"
)
ALWAYS_OPEN = "id startTimeScheduled"


@dataclass(frozen=True, slots=True)
class Since:
    field: str
    at: datetime


@dataclass(frozen=True, slots=True)
class Page:
    nodes: list[Json]
    cursor: str | None
    has_more: bool


def title_id(client: Client) -> str:
    titles = client.ask(CENTRAL, "query { titles { id nameShortened } }")["data"]["titles"]
    for title in titles:
        if title["nameShortened"] == TITLE:
            return str(title["id"])
    msg = f"GRID has no title {TITLE}"
    raise GridError(msg)


def one(client: Client, match: str) -> Json | None:
    query = f"query {{ series(id: {json.dumps(match)}) {{ {FIELDS} }} }}"
    return client.ask(CENTRAL, query)["data"].get("series")


@dataclass(frozen=True, slots=True)
class Lister:
    client: Client
    title: str

    def matches(self, teams: Iterable[str], since: Since) -> Iterator[Json]:
        cursor, has_more = None, True
        while has_more:
            page = self._take(frozenset(teams), since, cursor, PAGE)
            yield from page.nodes
            cursor, has_more = page.cursor, page.has_more and page.cursor is not None

    def _take(self, teams: frozenset[str], since: Since, cursor: str | None, first: int) -> Page:
        try:
            return self._page(FIELDS, teams, since, cursor, first)
        except GridError as e:
            if not e.is_denied:
                raise
        if first == 1:
            closed = self._page(ALWAYS_OPEN, teams, since, cursor, 1)
            log.warning("%d match in the list is closed to this key", len(closed.nodes))
            return Page([], closed.cursor, closed.has_more)
        half = first // 2
        start = self._take(teams, since, cursor, half)
        if not start.has_more:
            return start
        rest = self._take(teams, since, start.cursor, first - half)
        return Page(start.nodes + rest.nodes, rest.cursor, rest.has_more)

    def _page(
        self, fields: str, teams: frozenset[str], since: Since, cursor: str | None, first: int
    ) -> Page:
        after = f", after: {json.dumps(cursor)}" if cursor else ""
        query = (
            f"query {{ allSeries(first: {first}{after}, orderBy: StartTimeScheduled, "
            f"orderDirection: ASC, filter: {{titleIds: {{in: [{json.dumps(self.title)}]}}, "
            f"{since.field}: {{gte: {json.dumps(since.at.isoformat())}}}, "
            f"teamIds: {{in: {json.dumps(sorted(teams))}}}}}) "
            f"{{ totalCount pageInfo {{ hasNextPage endCursor }} "
            f"edges {{ node {{ {fields} }} }} }} }}"
        )
        found = self.client.ask(CENTRAL, query)["data"]["allSeries"]
        info = found["pageInfo"]
        nodes = [edge["node"] for edge in found["edges"]]
        return Page(nodes, info["endCursor"], info["hasNextPage"])
