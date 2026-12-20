from val_scout.core.hits import league_top, top_cells


def _r(cells: set[int], who: str) -> tuple[frozenset[int], str]:
    return frozenset(cells), who


def test_a_cell_needs_three_rounds_from_two_series() -> None:
    rounds = [_r({1, 2}, "s1"), _r({1}, "s2"), _r({1, 2}, "s2"), _r({2}, "s2")]
    assert top_cells(rounds) == {1, 2}
    assert top_cells([_r({1}, "s1")] * 3) == frozenset()


def test_the_top_set_holds_three_cells() -> None:
    rounds = [_r({1, 2, 3, 4}, "s1"), _r({1, 2, 3, 4}, "s2"), _r({1, 2, 3, 4}, "s3")]
    assert top_cells(rounds) == {1, 2, 3}


def test_the_league_set_needs_ten_rounds_from_three_teams() -> None:
    rounds = [_r({7}, "x")] * 5 + [_r({7, 8}, "y")] * 3 + [_r({8}, "z")] * 2
    assert league_top(rounds) == {7, 8}
    assert league_top(rounds[:-1]) == frozenset()
    assert league_top([_r({7}, "x")] * 12) == frozenset()
