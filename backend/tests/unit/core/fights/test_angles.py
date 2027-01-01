from val_scout.core.fights.angles import league_cell, sight, top_angle

A, B = (10, 50), (10, 60)


def test_the_top_angle_needs_three_kills_from_two_series() -> None:
    assert top_angle([(A, 1), (A, 2), (A, 2), (B, 1)]) == A
    assert top_angle([(A, 1), (A, 1), (A, 1)]) is None
    assert top_angle([(A, 1), (A, 2)]) is None
    assert top_angle([]) is None


def test_a_tie_goes_to_the_lower_cells() -> None:
    assert top_angle([(B, 1), (A, 1), (A, 2), (B, 2), (A, 3), (B, 3)]) == A


def test_the_league_cell_needs_ten_kills_from_three_teams() -> None:
    kills = [("x", 60)] * 4 + [("y", 50)] * 3 + [("z", 50)] * 3
    assert league_cell(kills) == 50
    assert league_cell(kills[:-1]) is None
    assert league_cell([("x", 50)] * 5 + [("y", 50)] * 5 + [("x", 50)] * 5) is None


def test_a_sight_points_along_the_mean_line_of_fire() -> None:
    s = sight([(0.5, 0.5, 0.7, 0.5)] * 3 + [(0.5, 0.5, 0.5, 0.7)])
    assert s.bearing == 18
    assert s.spread == 60
    assert s.reach == 0.2


def test_a_tight_sight_keeps_the_narrowest_cone() -> None:
    s = sight([(0.1, 0.1, 0.4, 0.1)] * 3)
    assert (s.bearing, s.spread, s.reach) == (0, 8, 0.3)
