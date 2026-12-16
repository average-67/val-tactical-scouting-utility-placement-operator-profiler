from bisect import bisect_left
from collections import defaultdict
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.aim import (
    AIM_CASTS,
    AIM_EVENT_CASTS,
    AIM_LEAGUE_CASTS,
    AIM_LEAGUE_TEAMS,
    AIM_SERIES,
    AIM_TIGHT,
    Vec,
    aimed,
    direction,
)
from val_scout.dao.build_reads import ledger as ledger_reads
from val_scout.services.ledger import game_info

if TYPE_CHECKING:
    from collections.abc import Iterator
    from datetime import datetime

    from sqlalchemy import Connection, Subquery

type Spot = tuple[str, str, str, str, int, int]  # team, player, ability, map, cell x, cell y
type Cell = tuple[str, str, int, int]  # ability, map, cell x, cell y


class Cast(NamedTuple):
    at: datetime  # the event's first game, the order events are judged in
    played: datetime  # the game's own start: an overlapping event's later casts are not history
    event: str
    series: str
    view: Vec


class Trial(NamedTuple):
    team: str
    hit: int
    n: int
    league: float


# For every spot of a player's aimed casts and every event after three series of history that aim
# alike: the casts of the event aimed within the angle of the history's direction, and the share
# of other teams' earlier casts in the same cell that are.
def trials(conn: Connection, u: Subquery) -> Iterator[Trial]:
    info = game_info(conn)
    started: dict[str, datetime] = {}
    for game, *_, at in ledger_reads.games(conn, u):
        started[game] = min(at, started.get(game, at))
    spots: dict[Spot, list[Cast]] = defaultdict(list)
    cells: dict[Cell, list[tuple[datetime, str, Vec]]] = defaultdict(list)
    for team, game, ability, player, cx, cy, *view in ledger_reads.aim_casts(conn, u):
        m, at = info.map[game], info.event_start[info.event[game]]
        v = (view[0], view[1], view[2])
        spots[team, player, ability, m, cx, cy].append(
            Cast(at, started[game], info.event[game], info.series[game], v)
        )
        cells[ability, m, cx, cy].append((started[game], team, v))
    for found in cells.values():
        found.sort(key=lambda c: c[0])
    starts = {cell: [c[0] for c in found] for cell, found in cells.items()}
    for (team, _, ability, m, cx, cy), found in spots.items():
        found.sort(key=lambda c: c.at)
        cell = (ability, m, cx, cy)
        yield from _spot_trials(team, found, cells[cell], starts[cell])


def _spot_trials(
    team: str, found: list[Cast], league: list[tuple[datetime, str, Vec]], starts: list[datetime]
) -> Iterator[Trial]:
    i = 0
    while i < len(found):
        j = i
        while j < len(found) and found[j].event == found[i].event:
            j += 1
        before, event = [c for c in found[:i] if c.played < found[i].at], found[i:j]
        i = j
        if len(before) < AIM_CASTS or len(event) < AIM_EVENT_CASTS:
            continue
        if len({c.series for c in before}) < AIM_SERIES:
            continue
        tight, along = direction(c.view for c in before)
        if along is None or tight < AIM_TIGHT:
            continue
        others = [v for at, t, v in league[: bisect_left(starts, event[0].at)] if t != team]
        teams = {t for at, t, v in league[: bisect_left(starts, event[0].at)] if t != team}
        if len(others) < AIM_LEAGUE_CASTS or len(teams) < AIM_LEAGUE_TEAMS:
            continue
        yield Trial(
            team,
            aimed((c.view for c in event), along),
            len(event),
            aimed(others, along) / len(others),
        )
