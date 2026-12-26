from bisect import bisect_left
from collections import defaultdict
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.evidence import Share
from val_scout.core.hits import league_top as league_cells
from val_scout.core.hits import top_cells
from val_scout.dao.build_reads import hits as hit_reads
from val_scout.dao.build_reads import ledger as ledger_reads
from val_scout.dao.by_window import ByWindow
from val_scout.dao.run_cache import per_run
from val_scout.schemas.enums import Side
from val_scout.schemas.maps import HitCell
from val_scout.services import rows
from val_scout.services.ledger import game_info

if TYPE_CHECKING:
    from collections.abc import Iterator
    from datetime import datetime

    from sqlalchemy import Connection, Subquery

type Key = tuple[str, str, str]  # (team, window, map)


class Round(NamedTuple):
    start: datetime
    event: str
    series: str
    cells: frozenset[int]


class LeagueRound(NamedTuple):
    start: datetime
    team: str
    cells: frozenset[int]


class Trial(NamedTuple):
    team: str
    series: str
    hit: int
    league_hit: int
    n: int


# per team, map, side, ability and later event with a top set: the event's rounds with a cast,
# those hitting the team's top cells, and the league's (other teams' earlier rounds)
def trials(conn: Connection, u: Subquery) -> Iterator[Trial]:
    info = game_info(conn)
    started: dict[str, datetime] = {}
    for game, *_, at in ledger_reads.games(conn, u):
        started[game] = min(at, started.get(game, at))
    hit: dict[tuple[str, str, int, str, str], set[int]] = defaultdict(set)
    for team, game, rnd, side, ability, at in hit_reads.hit_rounds(conn, u):
        hit[team, game, rnd, side, ability].add(at)
    mine: dict[tuple[str, str, str, str], list[Round]] = defaultdict(list)
    league: dict[tuple[str, str, str], list[LeagueRound]] = defaultdict(list)
    for team, game, rnd, side, ability in hit_reads.used_rounds(conn, u):
        m, at = info.map[game], started[game]
        cells = frozenset(hit.get((team, game, rnd, side, ability), ()))
        mine[team, m, side, ability].append(Round(at, info.event[game], info.series[game], cells))
        if cells:
            league[m, side, ability].append(LeagueRound(at, team, cells))
    for found in league.values():
        found.sort(key=lambda r: r.start)
    starts = {k: [r.start for r in found] for k, found in league.items()}
    for (team, m, side, ability), found in mine.items():
        key = (m, side, ability)
        if key not in league:
            continue
        for e in sorted({r.event for r in found}, key=lambda event: info.event_start[event]):
            cut = info.event_start[e]
            earlier = league[key][: bisect_left(starts[key], cut)]
            yield from _event(
                team, found, e, cut, [(r.cells, r.team) for r in earlier if r.team != team]
            )


def _event(
    team: str,
    found: list[Round],
    event: str,
    cut: datetime,
    others: list[tuple[frozenset[int], str]],
) -> Iterator[Trial]:
    own = top_cells([(r.cells, r.series) for r in found if r.start < cut and r.cells])
    rival = league_cells(others)
    there = [r for r in found if r.event == event]
    if not own or not rival:
        return
    for series in sorted({r.series for r in there}):
        rounds = [r for r in there if r.series == series]
        yield Trial(
            team,
            series,
            sum(bool(r.cells & own) for r in rounds),
            sum(bool(r.cells & rival) for r in rounds),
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
        out[window].setdefault((team, window, m), []).append(
            HitCell(
                cell=at,
                side=Side(side),
                ability=ability,
                rounds=Share(count=n, total=used[team, window, m, side, ability]),
            )
        )
    return out


hit_cells = per_run(ByWindow(_read))


def build(conn: Connection, team: str, window: str, map_name: str) -> list[HitCell]:
    return hit_cells(conn, map_name, window).get((team, window, map_name), [])
