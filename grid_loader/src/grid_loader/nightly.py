from dataclasses import dataclass, field
from datetime import datetime, timedelta
from typing import TYPE_CHECKING

from grid_loader.database import known
from grid_loader.grid import listing as lists
from grid_loader.grid.client import GridError
from grid_loader.grid.listing import Lister, Since
from grid_loader.grid.states import States
from grid_loader.read.sources import open_access
from grid_loader.rows.identity import split_academies
from grid_loader.rows.numbers import HACKATHON_MATCH
from grid_loader.rows.update import Before, Found
from grid_loader.settings import OPPONENTS_SINCE, OUR_TEAMS_SINCE

if TYPE_CHECKING:
    from collections.abc import Iterable

    from psycopg import Connection

    from grid_loader.grid.client import Client
    from grid_loader.read.models import Json, Listing, State

LATE = timedelta(days=1)
ASK_AGAIN = timedelta(days=30)
WAITING = """
select id from matches where (status = 'planned' and started_at < %s)
  or (excluded_reason in ('not finished', 'no game data') and started_at > %s)
"""
TOLD = 5


def read(db: Connection, client: Client, now: datetime) -> tuple[Found, Before]:
    last = known.checked_at(db)
    ours = known.our_teams(db)
    near = ours | known.met_teams(db)
    never = frozenset(known.numbers(db).by_kind[HACKATHON_MATCH])
    night = _Night(client, now, ours, never, known.fields(db))
    said = []
    if known.has_open_access(db):
        night.list_since(near, Since("updatedAt", last - LATE))
    else:
        said.append(f"the first time from GRID: every match since {OUR_TEAMS_SINCE.year}")
        night.list_since(ours, Since("startTimeScheduled", OUR_TEAMS_SINCE))
        night.list_since(near, Since("startTimeScheduled", OPPONENTS_SINCE))
    night.list_again(known.grid_ids(db, "match", WAITING, now, now - ASK_AGAIN))
    night.download()
    if strangers := night.met_teams() - near:
        said.append(f"{len(strangers)} teams met for the first time")
        night.list_since(strangers, Since("startTimeScheduled", OPPONENTS_SINCE))
        night.download()
    known.save_fields(db, night.fields)
    is_complete = not night.failed or last <= now - ASK_AGAIN
    if night.failed:
        said.insert(0, _failures(db, night.failed))
    here = known.grid_ids(db, "match", "select id from matches where status = 'played'")
    kept = {k: v for k, v in night.listings.items() if night.states.get(k) or k not in here}
    games = [g for sid in sorted(kept) if (s := night.states.get(sid)) for g in s.games]
    split_academies(games, known.numbers(db).by_kind["team"])
    found = Found(
        games=games,
        listings=kept,
        states=night.states,
        checked_at=now if is_complete else last,
        said=said,
    )
    return found, Before(
        patches=known.patches(db),
        team_names=known.team_names(db),
        ours=ours,
        near=near | strangers,
    )


@dataclass(slots=True)
class _Night:
    client: Client
    now: datetime
    ours: frozenset[str]
    never: frozenset[str]
    fields: dict[str, str]
    listings: dict[str, Listing] = field(default_factory=dict)
    states: dict[str, State | None] = field(default_factory=dict)
    failed: dict[str, str] = field(default_factory=dict)
    title: str = field(init=False)

    def __post_init__(self) -> None:
        self.title = lists.title_id(self.client)

    def list_since(self, teams: Iterable[str], since: Since) -> None:
        self._add(
            node
            for node in Lister(self.client, self.title).matches(teams, since)
            if self._is_wanted(node)
        )

    def list_again(self, waiting: Iterable[str]) -> None:
        for sid in sorted(set(waiting) - self.listings.keys() - self.never):
            if node := lists.one(self.client, sid):
                self._add([node])

    def download(self) -> None:
        started = sorted(
            (found.starts_at, sid)
            for sid, found in self.listings.items()
            if found.starts_at <= self.now
        )
        todo = [sid for _, sid in started if sid not in self.states]
        if not todo:
            return
        settled = [sid for at, sid in started if at < self.now - LATE]
        states = States(self.client, self.fields, settled or todo)
        for sid in todo:
            self._download(states, sid)

    def met_teams(self) -> frozenset[str]:
        return frozenset(
            team
            for sid, state in self.states.items()
            if state and state.is_finished
            for teams in [self.listings[sid].teams]
            if self.listings[sid].starts_at >= OPPONENTS_SINCE and self.ours & set(teams)
            for team in teams
        )

    def _add(self, nodes: Iterable[Json]) -> None:
        for node in nodes:
            if node["id"] not in self.never and (found := open_access.listing(node)):
                self.listings.setdefault(node["id"], found)

    def _is_wanted(self, node: Json) -> bool:
        teams = {team["baseInfo"]["id"] for team in node["teams"]}
        starts_at = datetime.fromisoformat(node["startTimeScheduled"])
        return bool(self.ours & teams) or starts_at >= OPPONENTS_SINCE

    def _download(self, states: States, sid: str) -> None:
        try:
            answer = states.read(sid)
        except GridError as e:
            self.states[sid] = None
            if not e.is_denied:
                self.failed[sid] = str(e).replace(sid, "")
            return
        self.states[sid] = open_access.state(sid, self.listings[sid], answer)


def _failures(db: Connection, failed: dict[str, str]) -> str:
    numbers = known.numbers(db).by_kind["match"]
    reasons = "; ".join(
        f"match {numbers.get(sid, 'not here yet')}: {reason}"
        for sid, reason in list(failed.items())[:TOLD]
    )
    return f"matches that could not be read: {len(failed)}, the next night tries again ({reasons})"
