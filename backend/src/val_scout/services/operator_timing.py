# B6: where the team's Operator holders stand on one map in the window: on defense, whether they
# stand forward or held back in each time window of the round, and the cells they stand in.

from collections import defaultdict
from functools import cache
from typing import TYPE_CHECKING

from sqlalchemy import and_, func, select

from val_scout.core.evidence import Rate
from val_scout.core.rules import FORWARD, ROUND_SECONDS
from val_scout.dao.build_schema import sniper_positions, team_round
from val_scout.schemas.enums import Stance, Unit
from val_scout.schemas.operator_timing import OperatorTimingOut, TimingWindow
from val_scout.services import maps, rows
from val_scout.services.operator import WEAPON

if TYPE_CHECKING:
    from sqlalchemy import Connection, Select

WINDOWS = ((0, 20), (20, 40), (40, 60), (60, ROUND_SECONDS))
type Key = tuple[str, str, str]  # (team, window, map)


# the team's holder positions in the first `ROUND_SECONDS` with their window and side
def _positions(*cols: object) -> Select:
    k, sp, tr = rows.kept(), sniper_positions.c, team_round.c
    return (
        select(k.c.team_id, k.c.window, k.c.map, *cols)
        .join_from(sniper_positions, k, and_(sp.game_id == k.c.game_id, sp.team_id == k.c.team_id))
        .join(
            team_round,
            and_(tr.game_id == sp.game_id, tr.round == sp.round, tr.team_id == sp.team_id),
        )
        .where(sp.weapon == WEAPON, sp.t <= ROUND_SECONDS)
    )


# (team, window, map) -> [cell, side, positions], cells over the floor only
@cache
def holder_cells(conn: Connection) -> dict[Key, list[tuple[int, str, int]]]:
    sp, tr, b = sniper_positions.c, team_round.c, maps.box_table(conn)
    k = rows.kept()
    at = maps.cell(sp.x, sp.y, b).label("cell")
    n = func.count().label("n")
    query = (
        _positions(at, tr.side, n)
        .join(b, b.c.map == k.c.map)
        .where(maps.inside(sp.x, sp.y, b), tr.side.in_(maps.SIDES))
        .group_by(k.c.team_id, k.c.window, k.c.map, at, tr.side)
        .having(n >= maps.MIN_CELL)
    )
    out = defaultdict(list)
    for team, window, m, cell, side, count in conn.execute(query):
        out[team, window, m].append((cell, side, count))
    return out


# 1 when (x, y) on defense stands past its nearest plant site toward the attackers by `FORWARD`
# of the spawn-to-spawn distance (services/spots.py `stance`); None when the map's spawns or
# sites are unknown
def _forward(m: str, conn: Connection, x: float, y: float) -> bool | None:
    spawns, sites = maps.landmarks(conn, m)
    if not sites or set(maps.SIDES) - spawns.keys():
        return None
    (ox, oy), (ex, ey) = spawns["defender"], spawns["attacker"]
    ax, ay = ex - ox, ey - oy
    length = max(ax * ax + ay * ay, 1.0)

    def progress(px: float, py: float) -> float:
        return ((px - ox) * ax + (py - oy) * ay) / length

    sx, sy = min(sites, key=lambda s: (s[0] - x) ** 2 + (s[1] - y) ** 2)
    return progress(x, y) - progress(sx, sy) > FORWARD


# (team, window, map) -> window index -> (rounds with a holder forward, rounds with a holder)
@cache
def stances(conn: Connection) -> dict[Key, dict[int, tuple[int, int]]]:
    sp, tr = sniper_positions.c, team_round.c
    query = _positions(sp.game_id, sp.round, sp.t, sp.x, sp.y).where(
        tr.side == "defender", sp.t >= 0, sp.x.is_not(None)
    )
    rounds: dict[tuple, bool] = {}
    unknown: set[str] = set()
    # read whole first: the landmarks query below would end a streamed result on this connection
    for team, window, m, game, rnd, t, x, y in conn.execute(query).all():
        i = next(i for i, (_, end) in enumerate(WINDOWS) if t < end or end == ROUND_SECONDS)
        ahead = _forward(m, conn, x, y)
        if ahead is None:
            unknown.add(m)
        key = (team, window, m, i, game, rnd)
        rounds[key] = rounds.get(key, False) or bool(ahead)
    out: dict[Key, dict[int, tuple[int, int]]] = defaultdict(dict)
    for (team, window, m, i, _, _), ahead in rounds.items():
        if m in unknown:
            continue
        x, n = out[team, window, m].get(i, (0, 0))
        out[team, window, m][i] = (x + ahead, n + 1)
    return out


def _window(i: int, x: int, n: int) -> TimingWindow:
    stance = Stance.none if not n else Stance.forward if 2 * x > n else Stance.held_back
    start, end = WINDOWS[i]
    return TimingWindow(
        start_s=start, end_s=end, stance=stance, rate=Rate(x=x, n=n, unit=Unit.rounds)
    )


def build(conn: Connection, team: str, window: str, map_name: str) -> OperatorTimingOut:
    key = (team, window, map_name)
    found = stances(conn).get(key, {})
    return OperatorTimingOut(
        windows=[_window(i, *found.get(i, (0, 0))) for i in range(len(WINDOWS))],
        layer=maps.layer(holder_cells(conn).get(key, [])),
    )
