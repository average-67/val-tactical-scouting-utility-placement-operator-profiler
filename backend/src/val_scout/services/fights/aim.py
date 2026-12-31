from bisect import bisect_left
from collections import defaultdict
from itertools import groupby
from math import floor
from operator import attrgetter
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.agents.abilities import CLASS_OF
from val_scout.core.fights.aim import (
    AIM_CASTS,
    AIM_CELL,
    AIM_CLASSES,
    AIM_EVENT_CASTS,
    AIM_LEAGUE_CASTS,
    AIM_LEAGUE_TEAMS,
    AIM_SERIES,
    AIM_TIGHT,
    Vec,
    aimed,
    direction,
)
from val_scout.core.map.minimaps import place
from val_scout.dao.reads.events import casts
from val_scout.dao.reads.games import event_starts, games

if TYPE_CHECKING:
    from collections.abc import Iterator
    from datetime import datetime

    from val_scout.dao.reads.games import Game
    from val_scout.dao.store import Store

type Spot = tuple[str, int, str, str, int, int]
type Cell = tuple[str, str, int, int]


class Cast(NamedTuple):
    at: datetime
    played: datetime
    event: str
    series: int
    view: Vec


class LeagueCast(NamedTuple):
    at: datetime
    team: str
    view: Vec


class Trial(NamedTuple):
    team: str
    hit: int
    n: int
    league: float


def _views(store: Store, g: Game, team: str) -> Iterator[tuple[int, str, int, int, Vec]]:
    for c in casts(store, g.map).get((g.game, team), ()):
        thrown = c.t >= 0 and c.slot != "ultimate" and CLASS_OF.get(c.ability) in AIM_CLASSES
        if thrown and c.u == c.u and c.view_x == c.view_x:
            at = place(g.map, c.u, c.v)
            x, y = floor(at.x / AIM_CELL), floor(at.y / AIM_CELL)
            yield c.player, c.ability, x, y, (c.view_x, c.view_y, c.view_z)


def trials(store: Store) -> Iterator[Trial]:
    begins = event_starts(store)
    spots: dict[Spot, list[Cast]] = defaultdict(list)
    cells: dict[Cell, list[LeagueCast]] = defaultdict(list)
    for g in games(store):
        for team in g.teams:
            for player, ability, x, y, view in _views(store, g, team):
                thrown = Cast(begins[g.event_key], g.started_at, g.event_key, g.series, view)
                spots[team, player, ability, g.map, x, y].append(thrown)
                cells[ability, g.map, x, y].append(LeagueCast(g.started_at, team, view))
    for (team, _, ability, name, x, y), found in spots.items():
        yield from _spot_trials(
            team, sorted(found, key=attrgetter("at", "event")), cells[ability, name, x, y]
        )


def _spot_trials(team: str, found: list[Cast], league: list[LeagueCast]) -> Iterator[Trial]:
    for _, thrown in groupby(found, key=attrgetter("event")):
        event = list(thrown)
        start = event[0].at
        before = [
            c for c in found if c.at <= start and c.event != event[0].event and c.played < start
        ]
        if len(before) < AIM_CASTS or len(event) < AIM_EVENT_CASTS:
            continue
        if len({c.series for c in before}) < AIM_SERIES:
            continue
        tight, along = direction(c.view for c in before)
        if along is None or tight < AIM_TIGHT:
            continue
        until = bisect_left(league, start, key=attrgetter("at"))
        earlier = [c for c in league[:until] if c.team != team]
        others, teams = [c.view for c in earlier], {c.team for c in earlier}
        if len(others) < AIM_LEAGUE_CASTS or len(teams) < AIM_LEAGUE_TEAMS:
            continue
        yield Trial(
            team,
            aimed((c.view for c in event), along),
            len(event),
            aimed(others, along) / len(others),
        )
