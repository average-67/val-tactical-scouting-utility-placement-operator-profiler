from val_scout.core.floor import (
    GRID_CM,
    MIN_CELL,
    MIN_GAMES,
    keep_cell,
    keep_group,
    one_game,
)


def test_floor_constants() -> None:
    assert (MIN_GAMES, MIN_CELL) == (2, 8)
    assert GRID_CM == 500


def test_a_group_of_one_game_is_dropped() -> None:
    assert [keep_group(n) for n in (1, 2)] == [False, True]
    assert [keep_cell(n) for n in (7, 8)] == [False, True]
    assert [one_game(n) for n in (0, 1, 2)] == [False, True, False]
