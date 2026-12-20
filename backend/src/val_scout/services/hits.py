from bisect import bisect_left
from collections import defaultdict
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.evidence import Share
from val_scout.core.hits import league_top as league_cells
from val_scout.core.hits import top_cells
from val_scout.dao.build_reads import hits as hit_reads
from val_scout.dao.build_reads import ledger as ledger_reads
from val_scout.dao.run_cache import ByWindow, per_run
from val_scout.schemas.enums import Side
from val_scout.schemas.maps import HitCell
from val_scout.services import rows
from val_scout.services.ledger import game_info

if TYPE_CHECKING:
    from collections.abc import Iterator
    from datetime import datetime

    from sqlalchemy import Connection, Subquery

type Key = tuple[str, str, str]  # (team, window, map)
type Round = tuple[
    datetime, str, str, str, frozenset[int]
]  # start, event, series, game:round, hits


class Trial(NamedTuple):
    team: str
    series: str
    hit: int
    league_hit: int
    n: int


# For every team, map, side and ability, and every event after history with a top set of hit
# cells: the event's rounds with the ability cast, those with a hit in the team's top cells, and
# those with a hit in the league's top cells (other teams' earlier rounds).
def trials(conn: Connection, u: Subquery) -> Iterator[Trial]:
    info = game_info(conn)
    started: dict[str, datetime] = {}
    for game, *_, at in ledger_reads.games(conn, u):
        started[game] = min(at, started.get(game, at))
    hit: dict[tuple[str, str, int, str, str], set[int]] = defaultdict(set)
    for team, game, rnd, side, ability, at in hit_reads.hit_rounds(conn, u):
        hit[team, game, rnd, side, ability].add(at)
    mine: dict[tuple[str, str, str, str], list[Round]] = defaultdict(list)
    league: dict[tuple[str, str, str], list[tuple[datetime, str, frozenset[int]]]] = defaultdict(
        list
    )
    for team, game, rnd, side, ability in hit_reads.used_rounds(conn, u):
        m, at = info.map[game], started[game]
        cells = frozenset(hit.get((team, game, rnd, side, ability), ()))
        mine[team, m, side, ability].append(
            (at, info.event[game], info.series[game], f"{game}:{rnd}", cells)
        )
        if cells:
            league[m, side, ability].append((at, team, cells))
    for found in league.values():
        found.sort(key=lambda r: r[0])
    starts = {k: [r[0] for r in found] for k, found in league.items()}
    for (team, m, side, ability), found in mine.items():
        key = (m, side, ability)
        if key not in league:
            continue
        for e in sorted({r[1] for r in found}, key=lambda e: info.event_start[e]):
            cut = info.event_start[e]
            earlier = league[key][: bisect_left(starts[key], cut)]
            yield from _event(team, found, e, cut, [(c, t) for _, t, c in earlier if t != team])


# the trials of one event: the team's top cells from its rounds before `cut`, against the league's
def _event(
    team: str,
    found: list[Round],
    event: str,
    cut: datetime,
    others: list[tuple[frozenset[int], str]],
) -> Iterator[Trial]:
    own = top_cells([(r[4], r[2]) for r in found if r[0] < cut and r[4]])
    rival = league_cells(others)
    there = [r for r in found if r[1] == event]
    if not own or not rival:
        return
    for series in sorted({r[2] for r in there}):
        rounds = [r for r in there if r[2] == series]
        yield Trial(
            team,
            series,
            sum(bool(r[4] & own) for r in rounds),
            sum(bool(r[4] & rival) for r in rounds),
            len(rounds),
        )


def _read(conn: Connection, scope: str, windows: list[str]) -> dict[str, dict[Key, list[HitCell]]]:
    used: dict[tuple[str, str, str, str, str], int] = {}
    for team, window, m, side, ability, n in hit_reads.used_counts(
        conn, rows.kept(conn), scope, windows
    ):
        used[team, window, m, side, ability] = n
    out: dict[str, dict[Key, list[HitCell]]] = {w: {} for w in windows}
    for team, window, m, side, ability, at, n in hit_reads.hit_cells(
        conn, rows.kept(conn), scope, windows
    ):
        total = used.get((team, window, m, side, ability), 0)
        out[window].setdefault((team, window, m), []).append(
            HitCell(
                cell=at,
                side=Side(side),
                ability=ability,
                rounds=Share(count=n, total=max(total, n)),
            )
        )
    return out


hit_cells = per_run(ByWindow(_read))


def build(conn: Connection, team: str, window: str, map_name: str) -> list[HitCell]:
    return hit_cells(conn, map_name, window).get((team, window, map_name), [])
