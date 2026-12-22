# Operator kill angles: a killer cell to a victim cell, on one map and side.

import math
import statistics
from collections import Counter
from typing import NamedTuple

ANGLE_GRID = 10  # cells per side of the grid served angles are counted on (the other maps use 20)
ANGLE_KILLS = 3  # kills a team's top angle needs
ANGLE_SERIES = 2  # ... from this many series
ANGLE_TOP = 8  # angles served per map and side
ANGLE_LEAGUE_KILLS = 10  # other teams' kills from the killer cell behind the league's angle
ANGLE_LEAGUE_TEAMS = 3

type Angle = tuple[int, int]  # killer cell, victim cell


# the most frequent angle (ties by lower cells), None unless it passes the kills and series gate
def top_angle(kills: list[tuple[Angle, str]]) -> Angle | None:
    """`kills` are (angle, series)."""
    if not kills:
        return None
    counts = Counter(a for a, _ in kills)
    best = min(counts, key=lambda a: (-counts[a], a))
    series = {s for a, s in kills if a == best}
    return best if counts[best] >= ANGLE_KILLS and len(series) >= ANGLE_SERIES else None


# the victim cell the league's kills from one killer cell most often ended in (ties by lower cell)
def league_cell(victims: list[tuple[str, int]]) -> int | None:
    """`victims` are (team, victim cell)."""
    if len(victims) < ANGLE_LEAGUE_KILLS or len({t for t, _ in victims}) < ANGLE_LEAGUE_TEAMS:
        return None
    counts = Counter(v for _, v in victims)
    return min(counts, key=lambda v: (-counts[v], v))


# Sight lines: where a holder looks from one spot, read from the line of fire of its kills.
SIGHT_TOP = 6  # spots served per map and side
SIGHT_MIN_SPREAD = 8  # degrees: half the narrowest cone drawn
SIGHT_MAX_SPREAD = 60  # degrees: half the widest
SIGHT_KEEP = 0.8  # the cone covers this share of the spot's kills, the farthest-off ones left out
SIGHT_MAX_REACH = 0.5  # of the minimap's width


class Sight(NamedTuple):
    bearing: int  # degrees on the image, 0 = right, 90 = down
    spread: int  # degrees each side of the bearing
    reach: float  # median killer-to-victim distance, a share of the minimap's width


# One spot's kills as (killer u, v, victim u, v): the mean direction of fire, the half-width that
# covers SIGHT_KEEP of the kills, and the median distance.
def sight(lines: list[tuple[float, float, float, float]]) -> Sight:
    angles = [math.atan2(vv - kv, vu - ku) for ku, kv, vu, vv in lines]
    mean = math.atan2(sum(map(math.sin, angles)), sum(map(math.cos, angles)))
    off = sorted(abs(math.remainder(a - mean, math.tau)) for a in angles)
    keep = off[max(0, math.ceil(SIGHT_KEEP * len(off)) - 1)]
    spread = min(SIGHT_MAX_SPREAD, max(SIGHT_MIN_SPREAD, round(math.degrees(keep))))
    reach = statistics.median(math.dist((ku, kv), (vu, vv)) for ku, kv, vu, vv in lines)
    return Sight(round(math.degrees(mean)) % 360, spread, round(min(reach, SIGHT_MAX_REACH), 3))
