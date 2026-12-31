from val_scout.core.fights.hits import league_top, top_cells


def _r[T](cells: set[int], who: T) -> tuple[frozenset[int], T]:
    return frozenset(cells), who


def test_a_cell_needs_three_rounds_from_two_series() -> None:
    rounds = [_r({1, 2}, 1), _r({1}, 2), _r({1, 2}, 2), _r({2}, 2)]
    assert top_cells(rounds) == {1, 2}
    assert top_cells([_r({1}, 1)] * 3) == frozenset()


def test_the_top_set_holds_three_cells() -> None:
    rounds = [_r({1, 2, 3, 4}, 1), _r({1, 2, 3, 4}, 2), _r({1, 2, 3, 4}, 3)]
    assert top_cells(rounds) == {1, 2, 3}


def test_the_league_set_needs_ten_rounds_from_three_teams() -> None:
    rounds = [_r({7}, "x")] * 5 + [_r({7, 8}, "y")] * 3 + [_r({8}, "z")] * 2
    assert league_top(rounds) == {7, 8}
    assert league_top(rounds[:-1]) == frozenset()
    assert league_top([_r({7}, "x")] * 12) == frozenset()
