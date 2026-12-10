import pytest

from val_scout.core.minimaps import MINIMAPS, cell_of, uv

# Aggregated places seen in the verification against the catalog minimaps: spawns and plant sites.


def test_ascent_spawn_and_sites_land_where_the_image_has_them() -> None:
    u, v = uv("ascent", -1240.0, -3570.0)  # attacker buy-phase median
    assert (round(u, 2), round(v, 2)) == (0.56, 0.66)
    u, v = uv("ascent", 6000.0, -7000.0)  # the site at the top of the image
    assert 0.25 < u < 0.4
    assert 0.08 < v < 0.22
    u, v = uv("ascent", -3000.0, -7500.0)  # the site at the bottom
    assert 0.2 < u < 0.35
    assert 0.73 < v < 0.85


def test_bind_attacker_spawn_and_both_sites() -> None:
    u, v = uv("bind", 4330.0, 589.0)
    assert (round(u, 2), round(v, 2)) == (0.61, 0.71)
    u, v = uv("bind", 11800.0, -4700.0)  # top-left site
    assert 0.2 < u < 0.4
    assert 0.2 < v < 0.35
    u, v = uv("bind", 11300.0, 2600.0)  # top-right site
    assert 0.65 < u < 0.8
    assert 0.25 < v < 0.4


def test_cells_count_rows_from_the_top_and_columns_from_the_left() -> None:
    u, v = uv("ascent", 6000.0, -7000.0)
    assert cell_of("ascent", 6000.0, -7000.0, 20) == int(v * 20) * 20 + int(u * 20)
    assert cell_of("ascent", 6000.0, -7000.0, 20) < cell_of("ascent", -3000.0, -7500.0, 20)


def test_a_point_off_the_image_raises() -> None:
    with pytest.raises(ValueError, match="ascent"):
        uv("ascent", 100_000.0, 0.0)
    with pytest.raises(ValueError, match="ascent"):
        cell_of("ascent", 0.0, -100_000.0, 20)


def test_every_map_in_the_data_has_a_transform() -> None:
    assert len(MINIMAPS) == 13
    assert all(m.x_mult > 0 > m.y_mult for m in MINIMAPS.values())
