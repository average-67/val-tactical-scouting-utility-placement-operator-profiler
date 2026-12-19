from collections import defaultdict
from functools import cache
from typing import TYPE_CHECKING

from val_scout.core.evidence import Evidence, Rate
from val_scout.core.rules import (
    FORWARD,
    LINE_KILLS,
    LINES_PER_SIDE,
    ROUND_SECONDS,
    SIDES,
    TIME_WINDOWS,
)
from val_scout.core.windows import ALL
from val_scout.dao.build_reads import positions as position_reads
from val_scout.dao.build_reads import rounds as round_reads
from val_scout.dao.run_cache import ByWindow, per_run
from val_scout.schemas.enums import Side, Stance, Unit, Weapon
from val_scout.schemas.operator_timing import KillLine, OperatorTimingOut, TimingWindow
from val_scout.services import maps, rows

if TYPE_CHECKING:
    from sqlalchemy import Connection

WINDOWS = TIME_WINDOWS
type Key = tuple[str, str, str]  # (team, window, map)


@per_run
@cache
def _holders_inside(conn: Connection, weapon: Weapon) -> None:
    maps.require_inside(position_reads.holder_off_image(conn, rows.kept(conn), weapon))


# a weapon's holder cells on a map, by window: a job holds its own windows only
def _read_holders(
    conn: Connection, scope: tuple[Weapon, str], windows: list[str]
) -> dict[str, dict[Key, list[maps.CellCount]]]:
    weapon, map_name = scope
    _holders_inside(conn, weapon)
    out: dict[str, dict[Key, list[maps.CellCount]]] = {w: {} for w in windows}
    for team, window, m, cell, side, count in position_reads.holder_cells(
        conn, rows.kept(conn), weapon, map_name, windows
    ):
        out[window].setdefault((team, window, m), []).append(maps.CellCount(cell, side, count))
    return out


holder_cells = per_run(ByWindow(_read_holders))


type RawLine = tuple[int, int, str, int, int]  # (from cell, to cell, side, kills, rounds)


# lines that repeat (kills and rounds both at LINE_KILLS or more); the LINES_PER_SIDE with most
# kills on each side
def pick_lines(found: list[RawLine]) -> list[KillLine]:
    repeated = sorted(
        (r for r in found if r[3] >= LINE_KILLS and r[4] >= LINE_KILLS),
        key=lambda r: (-r[3], -r[4], r[0], r[1]),
    )
    kept = [r for side in SIDES for r in [x for x in repeated if x[2] == side][:LINES_PER_SIDE]]
    return [
        KillLine(from_cell=a, to_cell=b, side=Side(s), kills=n, rounds=r)
        for a, b, s, n, r in sorted(
            kept, key=lambda r: (SIDES.index(r[2]), -r[3], -r[4], r[0], r[1])
        )
    ]


def _read_lines(
    conn: Connection, scope: tuple[Weapon, str], windows: list[str]
) -> dict[str, dict[Key, list[RawLine]]]:
    weapon, map_name = scope
    out: dict[str, dict[Key, list[RawLine]]] = {w: {} for w in windows}
    for team, window, m, start, end, side, kills, rounds in position_reads.kill_lines(
        conn, rows.kept(conn), weapon, map_name, windows
    ):
        out[window].setdefault((team, window, m), []).append((start, end, side, kills, rounds))
    return out


kill_lines = per_run(ByWindow(_read_lines))


type Geometry = tuple[float, float, float, float, float, list[tuple[float, float, float]]]


# The spawn-to-spawn axis of a map and each site's progress along it, worked out once per map:
# a position is placed against the sites millions of times.
@per_run
@cache
def _geometry(conn: Connection, m: str) -> Geometry | None:
    spawns, sites = maps.landmarks(conn, m)
    if not sites or set(SIDES) - spawns.keys():
        return None
    (ox, oy), (ex, ey) = spawns["defender"], spawns["attacker"]
    ax, ay = ex - ox, ey - oy
    length = max(ax * ax + ay * ay, 1.0)
    return (
        ox,
        oy,
        ax,
        ay,
        length,
        [(sx, sy, ((sx - ox) * ax + (sy - oy) * ay) / length) for sx, sy in sites],
    )


# Forward means past the nearest site toward attackers by FORWARD of the spawn-to-spawn distance.
def _forward(geometry: Geometry, x: float, y: float) -> bool:
    ox, oy, ax, ay, length, sites = geometry
    _, _, site = min(sites, key=lambda s: (s[0] - x) ** 2 + (s[1] - y) ** 2)
    return ((x - ox) * ax + (y - oy) * ay) / length - site > FORWARD


# whether a defender holder stood forward in one window of one round, per kept window and round
def _forward_rounds(conn: Connection, map_name: str, weapon: Weapon) -> dict[tuple, bool]:
    geometry = _geometry(conn, map_name)
    rounds: dict[tuple, bool] = {}
    if geometry is None:
        return rounds
    # read whole first: the landmarks query above would end a streamed result on this connection
    for team, window, m, game, rnd, t, x, y in position_reads.defender_positions(
        conn, rows.kept(conn), weapon, map_name
    ):
        i = next(i for i, (_, end) in enumerate(WINDOWS) if t < end or end == ROUND_SECONDS)
        key = (team, window, m, i, game, rnd)
        rounds[key] = rounds.get(key, False) or _forward(geometry, x, y)
    return rounds


# one map at a time: a map's job needs only its own positions
@per_run
@cache
def stances(
    conn: Connection, map_name: str, weapon: Weapon = Weapon.operator
) -> dict[Key, dict[int, tuple[int, int]]]:
    out: dict[Key, dict[int, tuple[int, int]]] = defaultdict(dict)
    for (team, window, m, i, _, _), ahead in _forward_rounds(conn, map_name, weapon).items():
        x, n = out[team, window, m].get(i, (0, 0))
        out[team, window, m][i] = (x + ahead, n + 1)
    return out


# one map's all-window counts per team, game and time window: what `val-scout evaluate` holds out
def game_stances(
    conn: Connection, map_name: str, weapon: Weapon = Weapon.operator
) -> dict[tuple[str, str, int], tuple[int, int]]:
    out: dict[tuple[str, str, int], list[int]] = defaultdict(lambda: [0, 0])
    for (team, window, _, i, game, _), ahead in _forward_rounds(conn, map_name, weapon).items():
        if window == ALL:
            out[team, game, i][0] += ahead
            out[team, game, i][1] += 1
    return {k: (x, n) for k, (x, n) in out.items()}


# every team's counts of a window and map, by time window: the league beside one team's
@per_run
@cache
def league_totals(
    conn: Connection, map_name: str, weapon: Weapon = Weapon.operator
) -> dict[str, dict[int, tuple[int, int]]]:
    out: dict[str, dict[int, list[int]]] = defaultdict(lambda: defaultdict(lambda: [0, 0]))
    for (_, window, _), found in stances(conn, map_name, weapon).items():
        for i, (x, n) in found.items():
            out[window][i][0] += x
            out[window][i][1] += n
    return {w: {i: (x, n) for i, (x, n) in found.items()} for w, found in out.items()}


# the league's rounds on every kept map, all window: the figure `val-scout evaluate` recounts
def league_curve(conn: Connection, weapon: Weapon = Weapon.operator) -> list[tuple[int, int]]:
    total = [[0, 0] for _ in WINDOWS]
    for m in sorted({m for _, _, m, _ in round_reads.map_counts(conn, rows.kept(conn))}):
        for i, (x, n) in league_totals(conn, m, weapon).get(ALL, {}).items():
            total[i][0] += x
            total[i][1] += n
    return [(x, n) for x, n in total]


def _window(i: int, x: int, n: int) -> TimingWindow:
    stance = Stance.none if not n else Stance.forward if 2 * x > n else Stance.held_back
    start, end = WINDOWS[i]
    return TimingWindow(
        start_s=start, end_s=end, stance=stance, rate=Rate(x=x, n=n, unit=Unit.rounds)
    )


# Only the Operator, the Outlaw and the Judge have enough positions for a layer (marshal: 34 cells
# in the meta window, odin: 0, and 6 of 590 Odin positions on Icebox are off the minimap, which the
# 1% guard rightly refuses; judge: 171 team x map units over 75 teams have a cell in the all window,
# the Outlaw 183 over 76): the layer of the others is empty and is not read at all.
LAYERED = frozenset({Weapon.operator, Weapon.outlaw, Weapon.judge})


def build(
    conn: Connection, team: str, window: str, map_name: str, weapon: Weapon = Weapon.operator
) -> OperatorTimingOut:
    key = (team, window, map_name)
    found = stances(conn, map_name, weapon).get(key, {})
    total = league_totals(conn, map_name, weapon).get(window, {})
    # every other team's rounds: the window's total minus this team's
    others = {
        i: (x - found.get(i, (0, 0))[0], n - found.get(i, (0, 0))[1]) for i, (x, n) in total.items()
    }
    cells = holder_cells(conn, (weapon, map_name), window).get(key, []) if weapon in LAYERED else []
    lines = kill_lines(conn, (weapon, map_name), window).get(key, []) if weapon in LAYERED else []
    return OperatorTimingOut(
        evidence=Evidence.history,
        windows=[_window(i, *found.get(i, (0, 0))) for i in range(len(WINDOWS))],
        league=[_window(i, *others.get(i, (0, 0))) for i in range(len(WINDOWS))],
        layer=maps.layer(map_name, cells),
        lines=pick_lines(lines),
    )
