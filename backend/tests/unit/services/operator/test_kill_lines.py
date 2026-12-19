from val_scout.core.rules import LINES_PER_SIDE
from val_scout.services.operator.timing import pick_lines


def test_a_line_needs_two_kills_from_two_rounds() -> None:
    found = [(1, 2, "defender", 3, 3), (1, 3, "defender", 1, 1), (1, 4, "defender", 3, 1)]
    assert [(x.from_cell, x.to_cell) for x in pick_lines(found)] == [(1, 2)]


def test_most_kills_first_and_cap_is_per_side() -> None:
    found = [(i, 0, "defender", 2 + i, 2) for i in range(LINES_PER_SIDE + 3)]
    found += [(0, 9, "attacker", 2, 2)]
    lines = pick_lines(found)
    sides = [x.side for x in lines]
    assert sides == ["attacker"] + ["defender"] * LINES_PER_SIDE
    defense = [x.kills for x in lines if x.side == "defender"]
    assert defense == sorted(defense, reverse=True)
    assert max(defense) == 2 + LINES_PER_SIDE + 2
