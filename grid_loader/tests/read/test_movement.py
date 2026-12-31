import pytest

from grid_loader.read.feed.map_view import MapView
from grid_loader.read.feed.movement import Track


def _track(*readings: tuple[float, tuple[float, float]]) -> Track:
    track = Track()
    for t, at in readings:
        track.place(t, at)
    return track


def test_a_place_between_two_readings_is_on_the_line() -> None:
    assert _track((0, (0, 0)), (10, (1000, 500))).at(5) == (500, 250)


def test_a_jump_is_not_a_line() -> None:
    track = _track((0, (0, 0)), (4, (14000, 14000)))
    assert track.at(1) == (0, 0)
    assert track.at(3) == (14000, 14000)


def test_a_place_is_not_known_long_after_a_reading_or_while_dead() -> None:
    track = _track((0, (0, 0)), (40, (100, 100)))
    assert track.at(20) is None
    track.alive(38, is_alive=False)
    assert track.at(40) is None


def test_a_walk_has_a_place_every_two_seconds_and_ends_with_the_last_known_one() -> None:
    track = _track(*((t, (t, t)) for t in range(0, 11, 5)))
    assert track.walk(0, 10) == [(t, t) for t in range(0, 11, 2)]
    track.alive(5, is_alive=False)
    assert track.walk(0, 10) == [(0, 0), (2, 2), (4, 4)]


def test_a_place_far_off_the_picture_is_not_shown() -> None:
    view = MapView(x_mult=0.0001, y_mult=-0.0001, x_add=0.5, y_add=0.5)
    assert view.on_picture((1000, 2000)) == pytest.approx((0.7, 0.4))
    assert view.on_picture((1000, 9000)) == (None, None)
    assert view.on_picture(None) == (None, None)
