from bisect import bisect_left
from collections import defaultdict
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.angles import (
    ANGLE_KILLS,
    ANGLE_SERIES,
    ANGLE_TOP,
    top_angle,
)
from val_scout.core.angles import league_cell as league_top
from val_scout.core.evidence import Share
from val_scout.core.rules import ANGLE_WEAPON
from val_scout.dao.build_reads import angles as angle_reads
from val_scout.dao.build_reads import ledger as ledger_reads
from val_scout.dao.run_cache import ByWindow, per_run
from val_scout.schemas.operator_timing import KillAngle
from val_scout.services import rows
from val_scout.services.ledger import game_info

if TYPE_CHECKING:
    from collections.abc import Iterator
    from datetime import datetime

    from sqlalchemy import Connection, Subquery

    from val_scout.schemas.enums import Weapon

type Key = tuple[str, str, str]  # (team, window, map)
type Found = list[tuple[str, int, int, int, int]]  # side, killer cell, victim cell, kills, series


class Kill(NamedTuple):
    at: datetime  # the game's own start
    event: str
    series: str
    game: str
    angle: tuple[int, int]


class Trial(NamedTuple):
    team: str
    series: str
    game: str
    hit: int
    league_hit: int
    n: int


# For every team, map and side, and every event after history that has a top angle: the event's
# kills from that angle's killer cell, those that ended in the angle's victim cell, and those that
# ended in the cell the league's earlier kills from the killer cell most often ended in.
def trials(conn: Connection, u: Subquery, weapon: Weapon = ANGLE_WEAPON) -> Iterator[Trial]:
    info = game_info(conn)
    started: dict[str, datetime] = {}
    for game, *_, at in ledger_reads.games(conn, u):
        started[game] = min(at, started.get(game, at))
    mine: dict[tuple[str, str, str], list[Kill]] = defaultdict(list)
    league: dict[tuple[str, str, int], list[tuple[datetime, str, int]]] = defaultdict(list)
    for team, game, side, a, b in angle_reads.weapon_kills(conn, u, weapon):
        m, at = info.map[game], started[game]
        mine[team, m, side].append(Kill(at, info.event[game], info.series[game], game, (a, b)))
        league[m, side, a].append((at, team, b))
    for found in league.values():
        found.sort(key=lambda c: c[0])
    starts = {k: [c[0] for c in found] for k, found in league.items()}
    for (team, m, side), found in mine.items():
        found.sort(key=lambda k: k.at)
        events = sorted({k.event for k in found}, key=lambda e: info.event_start[e])
        for e in events:
            cut = info.event_start[e]
            before = [(k.angle, k.series) for k in found if k.at < cut]
            top = top_angle(before)
            if top is None:
                continue
            a, b = top
            key = (m, side, a)
            earlier = league[key][: bisect_left(starts[key], cut)]
            rival = league_top([(t, v) for _, t, v in earlier if t != team])
            there = [k for k in found if k.event == e and k.angle[0] == a]
            if rival is None or not there:
                continue
            for series in sorted({k.series for k in there}):
                own = [k for k in there if k.series == series]
                yield Trial(
                    team,
                    series,
                    own[0].game,
                    sum(k.angle[1] == b for k in own),
                    sum(k.angle[1] == rival for k in own),
                    len(own),
                )


def _read(conn: Connection, scope: str, windows: list[str]) -> dict[str, dict[Key, Found]]:
    out: dict[str, dict[Key, Found]] = {w: {} for w in windows}
    for team, window, m, side, a, b, n, series in angle_reads.angle_cells(
        conn, rows.kept(conn), ANGLE_WEAPON, scope, windows
    ):
        out[window].setdefault((team, window, m), []).append((side, a, b, n, series))
    return out


angle_cells = per_run(ByWindow(_read))


def build(conn: Connection, team: str, window: str, map_name: str) -> list[KillAngle]:
    found = angle_cells(conn, map_name, window).get((team, window, map_name), [])
    total: dict[str, int] = defaultdict(int)
    for side, _, _, n, _ in found:
        total[side] += n
    out: list[KillAngle] = []
    for side in sorted(total):
        gated = [f for f in found if f[0] == side and f[3] >= ANGLE_KILLS and f[4] >= ANGLE_SERIES]
        gated.sort(key=lambda f: (-f[3], f[1], f[2]))
        out += [
            KillAngle(
                side=side, from_cell=a, to_cell=b, kills=Share(count=n, total=total[side]), series=s
            )
            for _, a, b, n, s in gated[:ANGLE_TOP]
        ]
    return out
