from val_scout.core.angles import league_cell, top_angle

A, B = (10, 50), (10, 60)


def test_the_top_angle_needs_three_kills_from_two_series() -> None:
    assert top_angle([(A, "s1"), (A, "s2"), (A, "s2"), (B, "s1")]) == A
    assert top_angle([(A, "s1"), (A, "s1"), (A, "s1")]) is None
    assert top_angle([(A, "s1"), (A, "s2")]) is None
    assert top_angle([]) is None


def test_a_tie_goes_to_the_lower_cells() -> None:
    assert top_angle([(B, "s1"), (A, "s1"), (A, "s2"), (B, "s2"), (A, "s3"), (B, "s3")]) == A


def test_the_league_cell_needs_ten_kills_from_three_teams() -> None:
    kills = [("x", 60)] * 4 + [("y", 50)] * 3 + [("z", 50)] * 3
    assert league_cell(kills) == 50
    assert league_cell(kills[:-1]) is None
    assert league_cell([("x", 50)] * 5 + [("y", 50)] * 5 + [("x", 50)] * 5) is None
