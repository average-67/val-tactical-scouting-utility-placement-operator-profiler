from collections import Counter

from val_scout.core.numbers.review import holds, is_line, passes_gate


def test_a_line_needs_rounds_series_and_share() -> None:
    assert is_line(6, 3, 0.25)
    assert not is_line(5, 3, 0.5)
    assert not is_line(6, 2, 0.5)
    assert not is_line(6, 3, 0.24)


def test_the_gate_drops_a_spot_one_series_carries() -> None:
    assert passes_gate(Counter({1: 3, 2: 3, 3: 2}))
    assert not passes_gate(Counter({1: 5, 2: 2, 3: 2}))
    assert not passes_gate(Counter({1: 4, 2: 2, 3: 1}))
    assert not passes_gate(Counter({1: 3, 2: 3}))
    assert not passes_gate(Counter())


def test_a_card_holds_at_half_the_older_rate() -> None:
    assert holds(0.4, 0.2)
    assert not holds(0.4, 0.19)
