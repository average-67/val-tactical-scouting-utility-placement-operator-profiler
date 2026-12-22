import math
import statistics
from collections import Counter
from typing import NamedTuple

ANGLE_GRID = 10  # cells per side of the grid served angles are counted on (the other maps use 20)
ANGLE_KILLS = 3
ANGLE_SERIES = 2
ANGLE_TOP = 8
ANGLE_LEAGUE_KILLS = 10  # other teams' kills from the killer cell behind the league's angle
ANGLE_LEAGUE_TEAMS = 3

type Angle = tuple[int, int]  # killer cell, victim cell


def top_angle(kills: list[tuple[Angle, str]]) -> Angle | None:
    """`kills` are (angle, series)."""
    if not kills:
        return None
    counts = Counter(a for a, _ in kills)
    best = min(counts, key=lambda a: (-counts[a], a))
    series = {s for a, s in kills if a == best}
    return best if counts[best] >= ANGLE_KILLS and len(series) >= ANGLE_SERIES else None


def league_cell(victims: list[tuple[str, int]]) -> int | None:
    """`victims` are (team, victim cell)."""
    if len(victims) < ANGLE_LEAGUE_KILLS or len({t for t, _ in victims}) < ANGLE_LEAGUE_TEAMS:
        return None
    counts = Counter(v for _, v in victims)
    return min(counts, key=lambda v: (-counts[v], v))


SIGHT_TOP = 6
SIGHT_MIN_SPREAD = 8  # degrees: half the narrowest cone drawn
SIGHT_MAX_SPREAD = 60  # degrees: half the widest
SIGHT_KEEP = 0.8  # the cone covers this share of the spot's kills, the farthest-off ones left out
SIGHT_MAX_REACH = 0.5  # of the minimap's width


class Sight(NamedTuple):
    bearing: int  # degrees on the image, 0 = right, 90 = down
    spread: int  # degrees each side of the bearing
    reach: float  # median killer-to-victim distance, a share of the minimap's width


# `lines` are (killer u, v, victim u, v)
def sight(lines: list[tuple[float, float, float, float]]) -> Sight:
    angles = [math.atan2(vv - kv, vu - ku) for ku, kv, vu, vv in lines]
    mean = math.atan2(sum(map(math.sin, angles)), sum(map(math.cos, angles)))
    off = sorted(abs(math.remainder(a - mean, math.tau)) for a in angles)
    keep = off[max(0, math.ceil(SIGHT_KEEP * len(off)) - 1)]
    spread = min(SIGHT_MAX_SPREAD, max(SIGHT_MIN_SPREAD, round(math.degrees(keep))))
    reach = statistics.median(math.dist((ku, kv), (vu, vv)) for ku, kv, vu, vv in lines)
    return Sight(round(math.degrees(mean)) % 360, spread, round(min(reach, SIGHT_MAX_REACH), 3))
