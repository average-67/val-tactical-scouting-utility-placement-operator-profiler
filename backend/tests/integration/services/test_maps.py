from typing import TYPE_CHECKING

from support import build_db, synthetic
from val_scout.core.floor import GRID
from val_scout.services import maps

if TYPE_CHECKING:
    from pathlib import Path

    from sqlalchemy import Connection


def test_the_utility_layer_counts_casts_per_cell_side_and_ability(spot_league: Connection) -> None:
    layer = maps.build(spot_league, "T", "all", synthetic.MAP)
    assert (layer.grid, layer.columns) == (GRID, ["cell", "side", "ability", "count"])
    assert layer.names == {
        "side": ["attacker", "defender"],
        "ability": ["nanoswarm", "toxic-screen", "turret"],
    }
    box = maps.boxes(spot_league)[synthetic.MAP]
    spot, turret = maps.cell_of(1000.0, 1000.0, box), maps.cell_of(5000.0, 5000.0, box)
    counts = {(r[0], layer.names["ability"][r[2]]): r[3] for r in layer.rows}
    assert counts[spot, "toxic-screen"] == 20
    assert counts[turret, "turret"] == 50
    assert all(r[1] == 1 and r[3] >= 8 for r in layer.rows)  # defense only; 8+ casts a cell


def test_a_cell_under_eight_casts_is_left_out(spot_league: Connection) -> None:
    layer = maps.build(spot_league, "O2", "all", synthetic.MAP)
    assert layer.rows == []  # 5 barrier orbs in all
    assert maps.build(spot_league, "T", "2024", synthetic.MAP).rows == []


def test_kills_from_games_without_kept_units_do_not_expand_map_frames(tmp_path: Path) -> None:
    rows = synthetic.tables()
    for row in rows["game_team"]:
        row |= {"map": synthetic.MAP, "event": "Cup 2025"}
    rows["games"].append({"game_id": "unkept", "map": synthetic.MAP})
    rows["kills"] = [{"game_id": "unkept", "kx": 100_000.0, "ky": 200_000.0}]
    engine = build_db.write(tmp_path / "build.duckdb", rows)
    maps.boxes.cache_clear()
    try:
        with engine.connect() as conn:
            outline = maps.outline(conn, synthetic.MAP)
            frame = maps.boxes(conn)[synthetic.MAP]
    finally:
        engine.dispose()
        maps.boxes.cache_clear()

    assert outline.x1 < 10_000
    assert outline.y1 < 10_000
    assert frame[1] < 10_000
    assert frame[3] < 10_000
