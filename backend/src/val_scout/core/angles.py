# Operator kill angles: a killer cell to a victim cell, on one map and side.

from collections import Counter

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
