# Where players look when they kill, for every gun: the cone each spot's kills were made in and how
# far away the victims stood. A record of the kills, not a forecast.

from collections import Counter, defaultdict
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.angles import ANGLE_GRID, ANGLE_KILLS, ANGLE_SERIES, SIGHT_TOP, sight
from val_scout.core.callouts import near
from val_scout.core.evidence import Share
from val_scout.core.floor import GRID
from val_scout.dao.build_reads import angles as angle_reads
from val_scout.dao.run_cache import ByWindow, per_run
from val_scout.schemas.enums import Side
from val_scout.schemas.maps import GunRange, SightLine
from val_scout.services import rows

if TYPE_CHECKING:
    from sqlalchemy import Connection

CLOSE_M, LONG_M = 15, 30  # metres: the bands a gun's kills are counted in

type Key = tuple[str, str, str]  # (team, window, map)


class Shot(NamedTuple):
    side: str
    series: str
    ku: float
    kv: float
    vu: float
    vv: float
    metres: float
    agent: str
    player: str  # id, never served


# a map's kills by window, then team and gun
def _read(
    conn: Connection, map_name: str, windows: list[str]
) -> dict[str, dict[Key, dict[str, list[Shot]]]]:
    out: dict[str, dict[Key, dict[str, list[Shot]]]] = {w: {} for w in windows}
    for team, window, m, gun, *shot, agent, player in angle_reads.sight_kills(
        conn, rows.kept(conn), map_name, windows
    ):
        guns = out[window].setdefault((team, window, m), {})
        guns.setdefault(gun, []).append(Shot(*shot, agent or "", player))
    return out


fire = per_run(ByWindow(_read))


def _cell(u: float, v: float, grid: int) -> int:
    return min(int(v * grid), grid - 1) * grid + min(int(u * grid), grid - 1)


def _most(found: Counter[str]) -> str:
    return min(found, key=lambda x: (-found[x], x)) if found else ""


# the spots (cells of ANGLE_GRID) a gun killed from most, each as the cone it fired in
def lines(conn: Connection, map_name: str, weapon: str, found: list[Shot]) -> list[SightLine]:
    out: list[SightLine] = []
    handles = rows.handles(conn)
    for side in sorted({f.side for f in found}):
        mine = [f for f in found if f.side == side]
        spots: dict[int, list[Shot]] = defaultdict(list)
        for f in mine:
            spots[_cell(f.ku, f.kv, ANGLE_GRID)].append(f)
        kept = [
            (c, fs)
            for c, fs in spots.items()
            if len(fs) >= ANGLE_KILLS and len({f.series for f in fs}) >= ANGLE_SERIES
        ]
        kept.sort(key=lambda x: (-len(x[1]), x[0]))
        for _, fs in kept[:SIGHT_TOP]:
            s = sight([f[2:6] for f in fs])
            at = _cell(sum(f.ku for f in fs) / len(fs), sum(f.kv for f in fs) / len(fs), GRID)
            out.append(
                SightLine(
                    weapon=weapon,
                    side=Side(side),
                    cell=at,
                    callout=near(map_name, at) or "",
                    bearing=s.bearing,
                    spread=s.spread,
                    reach=s.reach,
                    kills=Share(count=len(fs), total=len(mine)),
                    series=len({f.series for f in fs}),
                    agent=_most(Counter(f.agent for f in fs if f.agent)),
                    player=_most(Counter(handles[f.player] for f in fs if f.player in handles)),
                )
            )
    return out


# how far a gun's victims stood, per side
def ranges(weapon: str, found: list[Shot]) -> list[GunRange]:
    out = []
    for side in sorted({f.side for f in found}):
        far = [f.metres for f in found if f.side == side]
        close, long = sum(m < CLOSE_M for m in far), sum(m >= LONG_M for m in far)
        out.append(
            GunRange(
                weapon=weapon,
                side=Side(side),
                close=Share(count=close, total=len(far)),
                mid=Share(count=len(far) - close - long, total=len(far)),
                long=Share(count=long, total=len(far)),
            )
        )
    return out
