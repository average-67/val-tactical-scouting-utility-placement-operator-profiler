import math
import statistics
from collections import Counter
from typing import NamedTuple

ANGLE_GRID = 10
ANGLE_KILLS = 3
ANGLE_SERIES = 2
ANGLE_TOP = 8
ANGLE_LEAGUE_KILLS = 10
ANGLE_LEAGUE_TEAMS = 3

type Angle = tuple[int, int]


def top_angle(kills: list[tuple[Angle, int]]) -> Angle | None:
    if not kills:
        return None
    counts = Counter(a for a, _ in kills)
    best = min(counts, key=lambda a: (-counts[a], a))
    series = {s for a, s in kills if a == best}
    return best if counts[best] >= ANGLE_KILLS and len(series) >= ANGLE_SERIES else None


def league_cell(victims: list[tuple[str, int]]) -> int | None:
    if len(victims) < ANGLE_LEAGUE_KILLS or len({t for t, _ in victims}) < ANGLE_LEAGUE_TEAMS:
        return None
    counts = Counter(v for _, v in victims)
    return min(counts, key=lambda v: (-counts[v], v))


SIGHT_TOP = 6
SIGHT_MIN_SPREAD = 8
SIGHT_MAX_SPREAD = 60
SIGHT_KEEP = 0.8
SIGHT_MAX_REACH = 0.5


class Sight(NamedTuple):
    bearing: int
    spread: int
    reach: float


def sight(lines: list[tuple[float, float, float, float]]) -> Sight:
    angles = [math.atan2(vv - kv, vu - ku) for ku, kv, vu, vv in lines]
    mean = math.atan2(sum(map(math.sin, angles)), sum(map(math.cos, angles)))
    off = sorted(abs(math.remainder(a - mean, math.tau)) for a in angles)
    keep = off[max(0, math.ceil(SIGHT_KEEP * len(off)) - 1)]
    spread = min(SIGHT_MAX_SPREAD, max(SIGHT_MIN_SPREAD, round(math.degrees(keep))))
    reach = statistics.median(math.dist((ku, kv), (vu, vv)) for ku, kv, vu, vv in lines)
    return Sight(round(math.degrees(mean)) % 360, spread, round(min(reach, SIGHT_MAX_REACH), 3))
