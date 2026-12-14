from typing import TYPE_CHECKING

import pytest

from support import build_db, synthetic
from val_scout.core.floor import GRID
from val_scout.core.minimaps import cell_of, frame_image
from val_scout.dao import run_cache
from val_scout.services import maps

if TYPE_CHECKING:
    from pathlib import Path

    from sqlalchemy import Connection


def test_the_utility_layer_counts_casts_per_cell_side_and_ability(spot_league: Connection) -> None:
    layer = maps.build(spot_league, "T", "all", synthetic.MAP)
    assert (layer.grid, layer.columns) == (GRID, ["cell", "side", "ability", "count"])
    assert (layer.frame.image, layer.frame.grid) == (frame_image(synthetic.MAP), GRID)
    assert layer.frame.origin == "top-left"
    assert layer.names == {
        "side": ["attacker", "defender"],
        "ability": ["nanoswarm", "toxic-screen", "turret"],
    }
    spot, turret = cell_of(synthetic.MAP, 1000.0, 1000.0), cell_of(synthetic.MAP, 5000.0, 5000.0)
    counts = {(r[0], layer.names["ability"][r[2]]): r[3] for r in layer.rows}
    assert counts[spot, "toxic-screen"] == 20
    assert counts[turret, "turret"] == 50
    assert all(r[1] == 1 and r[3] >= 8 for r in layer.rows)  # defense only; 8+ casts a cell


def test_a_cell_under_eight_casts_is_left_out(spot_league: Connection) -> None:
    layer = maps.build(spot_league, "O2", "all", synthetic.MAP)
    assert layer.rows == []  # 5 barrier orbs in all
    assert maps.build(spot_league, "T", "2024", synthetic.MAP).rows == []


def test_kills_from_games_without_kept_units_do_not_expand_the_outline(tmp_path: Path) -> None:
    rows = synthetic.tables()
    for row in rows["game_team"]:
        row |= {"map": synthetic.MAP, "event": "Cup 2025"}
    rows["games"].append({"game_id": "unkept", "map": synthetic.MAP})
    rows["kills"] = [{"game_id": "unkept", "kx": 100_000.0, "ky": 200_000.0}]
    engine = build_db.write(tmp_path / "build.duckdb", rows)
    try:
        with engine.connect() as conn:
            outline = maps.outline(conn, synthetic.MAP)
    finally:
        engine.dispose()

    assert outline.x1 < 10_000
    assert outline.y1 < 10_000


def _layer_with_off_image_casts(tmp_path: Path, copies: int) -> None:
    rows = synthetic.tables()
    for row in rows["game_team"]:
        row |= {"map": synthetic.MAP, "event": "Cup 2025"}
    cast = next(c for c in rows["casts"] if c["team_id"] == "T")
    rows["casts"] += [cast | {"x": 90_000.0, "y": 90_000.0}] * copies
    engine = build_db.write(tmp_path / "build.duckdb", rows)
    run_cache.clear()
    try:
        with engine.connect() as conn:
            maps.build(conn, "T", "all", synthetic.MAP)
    finally:
        engine.dispose()
        run_cache.clear()


def test_a_map_with_many_positions_off_its_image_raises(tmp_path: Path) -> None:
    with pytest.raises(ValueError, match=r"bind: .* positions are off the minimap"):
        _layer_with_off_image_casts(tmp_path, copies=40)


def test_a_stray_position_off_the_image_is_dropped(tmp_path: Path) -> None:
    _layer_with_off_image_casts(tmp_path, copies=1)


def test_layer_rows_carry_their_cell_centre() -> None:
    layer = maps.layer(
        synthetic.MAP, [maps.CellCount(2 * GRID + 5, "attacker", 9, "x")], with_ability=True
    )
    assert (layer.u, layer.v) == ([0.275], [0.125])
