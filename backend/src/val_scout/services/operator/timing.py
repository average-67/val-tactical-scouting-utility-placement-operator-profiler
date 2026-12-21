from collections import Counter, defaultdict
from functools import cache
from typing import TYPE_CHECKING

from val_scout.core.angles import ANGLE_GRID, ANGLE_KILLS, ANGLE_SERIES, SIGHT_TOP, sight
from val_scout.core.callouts import near
from val_scout.core.evidence import Share
from val_scout.core.floor import GRID
from val_scout.core.rules import ANGLE_WEAPON, FORWARD, ROUND_SECONDS, SIDES, TIME_WINDOWS
from val_scout.core.windows import ALL
from val_scout.dao.build_reads import angles as angle_reads
from val_scout.dao.build_reads import positions as position_reads
from val_scout.dao.build_reads import rounds as round_reads
from val_scout.dao.run_cache import ByWindow, per_run
from val_scout.schemas.enums import Stance, Weapon
from val_scout.schemas.operator_timing import (
    OperatorTimingOut,
    SightLine,
    TimingWindow,
    WindowCell,
)
from val_scout.services import angles, maps, rows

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


# the cells a weapon's killers stood in on a map, by window
def _read_kills(
    conn: Connection, scope: tuple[Weapon, str], windows: list[str]
) -> dict[str, dict[Key, list[maps.CellCount]]]:
    weapon, map_name = scope
    out: dict[str, dict[Key, list[maps.CellCount]]] = {w: {} for w in windows}
    for team, window, m, cell, side, count in angle_reads.kill_cells(
        conn, rows.kept(conn), weapon, map_name, windows
    ):
        out[window].setdefault((team, window, m), []).append(maps.CellCount(cell, side, count))
    return out


kill_cells = per_run(ByWindow(_read_kills))

type Fire = tuple[
    str, str, float, float, float, float, str
]  # side, series, kill u v, victim u v, agent


def _read_fire(
    conn: Connection, scope: tuple[Weapon, str], windows: list[str]
) -> dict[str, dict[Key, list[Fire]]]:
    weapon, map_name = scope
    out: dict[str, dict[Key, list[Fire]]] = {w: {} for w in windows}
    for team, window, m, side, series, ku, kv, vu, vv, agent in angle_reads.sight_kills(
        conn, rows.kept(conn), weapon, map_name, windows
    ):
        out[window].setdefault((team, window, m), []).append(
            (side, series, ku, kv, vu, vv, agent or "")
        )
    return out


fire = per_run(ByWindow(_read_fire))


def _cell(u: float, v: float, grid: int) -> int:
    return min(int(v * grid), grid - 1) * grid + min(int(u * grid), grid - 1)


# the spots (cells of ANGLE_GRID) a team killed from most, each as the cone it fired in
def sight_lines(map_name: str, found: list[Fire]) -> list[SightLine]:
    out: list[SightLine] = []
    for side in sorted({f[0] for f in found}):
        mine = [f for f in found if f[0] == side]
        spots: dict[int, list[Fire]] = defaultdict(list)
        for f in mine:
            spots[_cell(f[2], f[3], ANGLE_GRID)].append(f)
        kept = [
            (c, fs)
            for c, fs in spots.items()
            if len(fs) >= ANGLE_KILLS and len({f[1] for f in fs}) >= ANGLE_SERIES
        ]
        kept.sort(key=lambda x: (-len(x[1]), x[0]))
        for _, fs in kept[:SIGHT_TOP]:
            s = sight([f[2:6] for f in fs])
            u = sum(f[2] for f in fs) / len(fs)
            v = sum(f[3] for f in fs) / len(fs)
            agents = Counter(f[6] for f in fs if f[6])
            out.append(
                SightLine(
                    side=side,
                    cell=_cell(u, v, GRID),
                    callout=near(map_name, _cell(u, v, GRID)) or "",
                    bearing=s.bearing,
                    spread=s.spread,
                    reach=s.reach,
                    kills=Share(count=len(fs), total=len(mine)),
                    series=len({f[1] for f in fs}),
                    agent=min(agents, key=lambda a: (-agents[a], a)) if agents else "",
                )
            )
    return out


# a map's defense rounds by team and window: the total every share of the page counts against
def _read_defense_rounds(
    conn: Connection, map_name: str, windows: list[str]
) -> dict[str, dict[Key, int]]:
    out: dict[str, dict[Key, int]] = {w: {} for w in windows}
    for team, window, m, n in position_reads.defense_rounds(
        conn, rows.kept(conn), map_name, windows
    ):
        out[window][team, window, m] = n
    return out


defense_rounds = per_run(ByWindow(_read_defense_rounds))


# a weapon's defense holder cells by time window (index into WINDOWS), rounds per cell
def _read_window_cells(
    conn: Connection, scope: tuple[Weapon, str], windows: list[str]
) -> dict[str, dict[Key, dict[int, dict[int, int]]]]:
    weapon, map_name = scope
    _holders_inside(conn, weapon)
    out: dict[str, dict[Key, dict[int, dict[int, int]]]] = {w: {} for w in windows}
    for team, window, m, i, cell, n in position_reads.holder_window_cells(
        conn, rows.kept(conn), weapon, map_name, windows
    ):
        out[window].setdefault((team, window, m), {}).setdefault(i, {})[cell] = n
    return out


window_cells = per_run(ByWindow(_read_window_cells))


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


TOP_CELLS = 5


def _top_cells(map_name: str, counts: dict[int, int], rounds: int) -> list[WindowCell]:
    top = sorted(counts.items(), key=lambda c: (-c[1], c[0]))[:TOP_CELLS]
    return [
        WindowCell(cell=c, callout=near(map_name, c) or "", rounds=Share(count=k, total=rounds))
        for c, k in top
    ]


def _window(
    i: int, x: int, n: int, cells: list[WindowCell] | None = None, rounds: int = 0
) -> TimingWindow:
    stance = Stance.none if not n else Stance.forward if 2 * x > n else Stance.held_back
    start, end = WINDOWS[i]
    return TimingWindow(
        start_s=start,
        end_s=end,
        stance=stance,
        rate=Share(count=x, total=n),
        cells=cells or [],
        no_operator_alive=Share(count=rounds - n if rounds else 0, total=rounds),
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
    killed = kill_cells(conn, (weapon, map_name), window).get(key, []) if weapon in LAYERED else []
    rounds = defense_rounds(conn, map_name, window).get(key, 0)
    by_window = (
        window_cells(conn, (weapon, map_name), window).get(key, {}) if weapon in LAYERED else {}
    )
    return OperatorTimingOut(
        windows=[
            _window(
                i,
                *found.get(i, (0, 0)),
                _top_cells(map_name, by_window.get(i, {}), rounds),
                rounds,
            )
            for i in range(len(WINDOWS))
        ],
        league=[_window(i, *others.get(i, (0, 0))) for i in range(len(WINDOWS))],
        layer=maps.layer(map_name, cells),
        kills=maps.layer(map_name, killed),
        sight_lines=sight_lines(map_name, fire(conn, (weapon, map_name), window).get(key, []))
        if weapon in LAYERED
        else [],
        angles=angles.build(conn, team, window, map_name) if weapon == ANGLE_WEAPON else [],
    )
