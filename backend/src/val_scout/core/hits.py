# Where a damaging ability hit players: a team's top hit cells for an ability on a map and side.

from collections import Counter

HIT_CELLS = 3  # cells a team's (and the league's) top set holds
HIT_ROUNDS = 3  # rounds with a hit a cell needs to be in the team's top set
HIT_SERIES = 2  # ... from this many series
HIT_LEAGUE_ROUNDS = 10  # other teams' rounds with a hit behind the league's top set
HIT_LEAGUE_TEAMS = 3


# the cells with the most rounds (ties by lower cell) that pass the rounds and series gate
def top_cells(rounds: list[tuple[frozenset[int], str]]) -> frozenset[int]:
    """`rounds` are (cells with a hit in the round, series)."""
    count: Counter[int] = Counter()
    series: dict[int, set[str]] = {}
    for cells, s in rounds:
        for c in cells:
            count[c] += 1
            series.setdefault(c, set()).add(s)
    ranked = sorted(count, key=lambda c: (-count[c], c))
    kept = [c for c in ranked if count[c] >= HIT_ROUNDS and len(series[c]) >= HIT_SERIES]
    return frozenset(kept[:HIT_CELLS])


# the league's top cells (the most rounds, ties by lower cell); empty under the rounds or teams gate
def league_top(rounds: list[tuple[frozenset[int], str]]) -> frozenset[int]:
    """`rounds` are (cells with a hit in the round, team)."""
    if len(rounds) < HIT_LEAGUE_ROUNDS or len({t for _, t in rounds}) < HIT_LEAGUE_TEAMS:
        return frozenset()
    count = Counter(c for cells, _ in rounds for c in cells)
    return frozenset(sorted(count, key=lambda c: (-count[c], c))[:HIT_CELLS])
