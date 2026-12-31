import math

from val_scout.core.fights.aim import WALL_CM, aimed, direction

X = (1.0, 0.0, 0.0)
Y = (0.0, 1.0, 0.0)


def test_casts_aimed_alike_have_a_mean_vector_of_length_one() -> None:
    tight, along = direction([X, X, X])
    assert (tight, along) == (1.0, X)


def test_opposite_aims_cancel() -> None:
    assert direction([X, (-1.0, 0.0, 0.0)]) == (0.0, None)


def test_a_cast_counts_within_25_degrees() -> None:
    near = (math.cos(math.radians(24)), math.sin(math.radians(24)), 0.0)
    far = (math.cos(math.radians(26)), math.sin(math.radians(26)), 0.0)
    assert aimed([X, near, far, Y], X) == 2


def test_a_wall_has_a_length_only_for_blaze() -> None:
    assert set(WALL_CM) == {"blaze"}
