import pytest

from val_scout.core.map.floor import GRID
from val_scout.core.map.minimaps import MINIMAPS, cell_of, place


@pytest.mark.parametrize(("u", "v"), [(0.56, 0.66), (0.31, 0.16), (0.01, 0.99)])
def test_a_place_on_the_image_and_its_cell_agree(u: float, v: float) -> None:
    for name in MINIMAPS:
        at = place(name, u, v)
        assert cell_of(name, at.x, at.y) == int(v * GRID) * GRID + int(u * GRID)


def test_a_place_off_the_image_has_no_cell() -> None:
    assert cell_of("ascent", 100_000.0, 0.0) is None


def test_every_map_in_the_data_has_a_transform() -> None:
    assert len(MINIMAPS) == 13
    assert all(m.x_mult > 0 > m.y_mult for m in MINIMAPS.values())
