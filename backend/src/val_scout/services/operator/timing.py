from collections import defaultdict
from functools import cache
from typing import TYPE_CHECKING

from val_scout.core.callouts import near
from val_scout.core.evidence import Share
from val_scout.core.rules import ANGLE_WEAPON, FORWARD, ROUND_SECONDS, SIDES, TIME_WINDOWS
from val_scout.core.windows import ALL, facing, is_opponent_window
from val_scout.dao.build_reads import angles as angle_reads
from val_scout.dao.build_reads import positions as position_reads
from val_scout.dao.build_reads import rounds as round_reads
from val_scout.dao.by_window import ByWindow
from val_scout.dao.run_cache import per_run
from val_scout.schemas.enums import Stance, Weapon
from val_scout.schemas.operator_timing import (
    OperatorTimingOut,
    TimingWindow,
    WindowCell,
)
from val_scout.services import angles, maps, rows, sights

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


# one map at a time: a map's job needs only its own positions; a team's `facing` windows (team "")
# hold its opponents' rounds, for the league
@per_run
@cache
def stances(
    conn: Connection, map_name: str, weapon: Weapon = Weapon.operator
) -> dict[Key, dict[int, tuple[int, int]]]:
    out: dict[Key, dict[int, tuple[int, int]]] = defaultdict(dict)
    opponents = rows.opponents(conn)
    for (team, window, m, i, game, _), ahead in _forward_rounds(conn, map_name, weapon).items():
        keys = [(team, window, m)]
        if not is_opponent_window(window):
            keys.append(("", facing(window, opponents[game, team]), m))
        for key in keys:
            x, n = out[key].get(i, (0, 0))
            out[key][i] = (x + ahead, n + 1)
    return out


# counts per team, game and time window
def game_stances(
    conn: Connection, map_name: str, weapon: Weapon = Weapon.operator
) -> dict[tuple[str, str, int], tuple[int, int]]:
    out: dict[tuple[str, str, int], list[int]] = defaultdict(lambda: [0, 0])
    for (team, window, _, i, game, _), ahead in _forward_rounds(conn, map_name, weapon).items():
        if window == ALL:
            out[team, game, i][0] += ahead
            out[team, game, i][1] += 1
    return {k: (x, n) for k, (x, n) in out.items()}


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


# Only these weapons have enough positions for a layer: Marshal and Odin have next to none
# (Odin on Icebox also fails the off-image guard), so their layer is empty and not read
LAYERED = frozenset({Weapon.operator, Weapon.outlaw, Weapon.judge})


def build(
    conn: Connection, team: str, window: str, map_name: str, weapon: Weapon = Weapon.operator
) -> OperatorTimingOut:
    key = (team, window, map_name)
    found = stances(conn, map_name, weapon).get(key, {})
    totals = league_totals(conn, map_name, weapon)
    every, met = totals.get(window, {}), totals.get(facing(window, team), {})

    # the league: the window's rounds less those of the team's own games, both sides
    def league(i: int) -> TimingWindow:
        (x, n), (mine_x, mine_n), (met_x, met_n) = (d.get(i, (0, 0)) for d in (every, found, met))
        return _window(i, x - mine_x - met_x, n - mine_n - met_n)

    cells = holder_cells(conn, (weapon, map_name), window).get(key, []) if weapon in LAYERED else []
    killed = kill_cells(conn, (weapon, map_name), window).get(key, []) if weapon in LAYERED else []
    rounds = defense_rounds(conn, map_name, window).get(key, 0)
    by_window = (
        window_cells(conn, (weapon, map_name), window).get(key, {}) if weapon in LAYERED else {}
    )
    shots = sights.fire(conn, map_name, window) if weapon in LAYERED else {}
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
        league=[league(i) for i in range(len(WINDOWS))],
        layer=maps.layer(map_name, cells),
        kills=maps.layer(map_name, killed),
        league_sight_lines=sights.lines(
            rows.handles(conn),
            map_name,
            weapon,
            [
                f
                for k, guns in shots.items()
                if k != key
                for f in guns.get(weapon, [])
                if f.victim_team != team
            ],
        ),
        angles=angles.build(conn, team, window, map_name) if weapon == ANGLE_WEAPON else [],
    )
