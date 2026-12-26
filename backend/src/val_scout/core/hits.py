from collections import Counter

HIT_CELLS = 3
HIT_ROUNDS = 3
HIT_SERIES = 2
HIT_LEAGUE_ROUNDS = 10  # other teams' rounds with a hit behind the league's top set
HIT_LEAGUE_TEAMS = 3


def top_cells(rounds: list[tuple[frozenset[int], str]]) -> frozenset[int]:
    """`rounds` are (cells with a hit in the round, series)."""
    count: Counter[int] = Counter()
    series: dict[int, set[str]] = {}
    for cells, s in rounds:
        for c in cells:
            count[c] += 1
            series.setdefault(c, set()).add(s)
    ranked = sorted(count, key=lambda cell: (-count[cell], cell))
    kept = [c for c in ranked if count[c] >= HIT_ROUNDS and len(series[c]) >= HIT_SERIES]
    return frozenset(kept[:HIT_CELLS])


def league_top(rounds: list[tuple[frozenset[int], str]]) -> frozenset[int]:
    """`rounds` are (cells with a hit in the round, team)."""
    if len(rounds) < HIT_LEAGUE_ROUNDS or len({t for _, t in rounds}) < HIT_LEAGUE_TEAMS:
        return frozenset()
    count = Counter(c for cells, _ in rounds for c in cells)
    return frozenset(sorted(count, key=lambda c: (-count[c], c))[:HIT_CELLS])
