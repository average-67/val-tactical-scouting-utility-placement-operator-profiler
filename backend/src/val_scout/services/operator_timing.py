from collections import defaultdict
from functools import cache
from typing import TYPE_CHECKING

from sqlalchemy import and_, func, select

from val_scout.core.evidence import Rate
from val_scout.core.rules import FORWARD, ROUND_SECONDS
from val_scout.dao.build_schema import sniper_positions, team_round
from val_scout.schemas.enums import Stance, Unit, Weapon
from val_scout.schemas.operator_timing import OperatorTimingOut, TimingWindow
from val_scout.services import maps, rows
from val_scout.services.reads import per_run

if TYPE_CHECKING:
    from sqlalchemy import Connection, Select

WINDOWS = ((0, 20), (20, 40), (40, 60), (60, ROUND_SECONDS))
type Key = tuple[str, str, str]  # (team, window, map)


def _positions(conn: Connection, weapon: Weapon, *cols: object) -> Select:
    k, sp, tr = rows.kept(conn), sniper_positions.c, team_round.c
    return (
        select(k.c.team_id, k.c.window, k.c.map, *cols)
        .join_from(sniper_positions, k, and_(sp.game_id == k.c.game_id, sp.team_id == k.c.team_id))
        .join(
            team_round,
            and_(tr.game_id == sp.game_id, tr.round == sp.round, tr.team_id == sp.team_id),
        )
        .where(sp.weapon == weapon, sp.t <= ROUND_SECONDS)
    )


@per_run
@cache
def holder_cells(
    conn: Connection, weapon: Weapon = Weapon.operator
) -> dict[Key, list[maps.CellCount]]:
    sp, tr, f = sniper_positions.c, team_round.c, maps.frame_table()
    k = rows.kept(conn)
    at = maps.cell(sp.x, sp.y, f).label("cell")
    n = func.count().label("n")
    joined = _positions(conn, weapon, k.c.map).join(f, f.c.map == k.c.map)
    maps.require_inside(conn, joined, sp.x, sp.y, f)
    query = (
        _positions(conn, weapon, at, tr.side, n)
        .join(f, f.c.map == k.c.map)
        .where(sp.x.is_not(None), tr.side.in_(maps.SIDES))
        .group_by(k.c.team_id, k.c.window, k.c.map, at, tr.side)
        .having(n >= maps.MIN_CELL)
    )
    out = defaultdict(list)
    for team, window, m, cell, side, count in conn.execute(query):
        out[team, window, m].append(maps.CellCount(cell, side, count))
    return out


# Forward means past the nearest site toward attackers by FORWARD of the spawn-to-spawn distance.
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


@per_run
@cache
def stances(
    conn: Connection, weapon: Weapon = Weapon.operator
) -> dict[Key, dict[int, tuple[int, int]]]:
    sp, tr = sniper_positions.c, team_round.c
    query = _positions(conn, weapon, sp.game_id, sp.round, sp.t, sp.x, sp.y).where(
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


# Only the Operator, the Outlaw and the Judge have the 8+ positions a cell needs (marshal: 34 cells
# in the meta window, odin: 0, and 6 of 590 Odin positions on Icebox are off the minimap, which the
# 1% guard rightly refuses; judge: 171 team x map units over 75 teams have a cell in the all window,
# the Outlaw 183 over 76): the layer of the others is empty and is not read at all.
LAYERED = frozenset({Weapon.operator, Weapon.outlaw, Weapon.judge})


def build(
    conn: Connection, team: str, window: str, map_name: str, weapon: Weapon = Weapon.operator
) -> OperatorTimingOut:
    key = (team, window, map_name)
    found = stances(conn, weapon).get(key, {})
    cells = holder_cells(conn, weapon).get(key, []) if weapon in LAYERED else []
    return OperatorTimingOut(
        windows=[_window(i, *found.get(i, (0, 0))) for i in range(len(WINDOWS))],
        layer=maps.layer(map_name, cells),
    )
