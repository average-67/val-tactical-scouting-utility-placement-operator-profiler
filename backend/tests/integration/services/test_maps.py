from collections import Counter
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
    assert (layer.grid, layer.columns) == (
        GRID,
        ["cell", "side", "ability", "callout", "rounds", "total", "count"],
    )
    assert (layer.frame.image, layer.frame.grid) == (frame_image(synthetic.MAP), GRID)
    assert layer.frame.origin == "top-left"
    assert {k: v for k, v in layer.names.items() if k != "callout"} == {
        "side": ["attacker", "defender"],
        "ability": ["nanoswarm", "toxic-screen", "turret"],
    }
    assert all(layer.names["callout"][r[3]] for r in layer.rows)  # every cell is named
    spot, turret = cell_of(synthetic.MAP, 1000.0, 1000.0), cell_of(synthetic.MAP, 5000.0, 5000.0)
    counts = {(r[0], layer.names["ability"][r[2]]): r[-1] for r in layer.rows}
    assert counts[spot, "toxic-screen"] == 20
    assert counts[turret, "turret"] == 50
    assert all(r[1] == 1 for r in layer.rows)  # defense only


def test_a_cell_of_few_casts_is_drawn(spot_league: Connection) -> None:
    layer = maps.build(spot_league, "O2", "all", synthetic.MAP)
    assert sum(r[-1] for r in layer.rows) == 5  # 5 barrier orbs in all
    assert maps.build(spot_league, "T", "2024", synthetic.MAP).rows == []


def _layer_with_off_image_casts(tmp_path: Path, copies: int) -> maps.UtilityLayer:
    rows = synthetic.tables()
    for row in rows["game_team"]:
        row |= {"map": synthetic.MAP, "event": "Cup 2025"}
    cast = next(c for c in rows["casts"] if c["team_id"] == "T")
    rows["casts"] += [cast | {"x": 90_000.0, "y": 90_000.0}] * copies
    engine = build_db.write(tmp_path / "build.duckdb", rows)
    run_cache.clear()
    try:
        with engine.connect() as conn:
            return maps.build(conn, "T", "all", synthetic.MAP)
    finally:
        engine.dispose()
        run_cache.clear()


def test_a_map_with_many_positions_off_its_image_raises(tmp_path: Path) -> None:
    with pytest.raises(ValueError, match=r"bind: .* positions are off the minimap"):
        _layer_with_off_image_casts(tmp_path, copies=40)


def test_a_stray_position_off_the_image_is_dropped(tmp_path: Path) -> None:
    layer = _layer_with_off_image_casts(tmp_path, copies=1)
    assert maps.drawn_casts(layer) == Counter({"nanoswarm": 50, "toxic-screen": 20, "turret": 50})


def test_layer_rows_carry_their_cell_centre() -> None:
    layer = maps.layer(
        synthetic.MAP, [maps.CellCount(2 * GRID + 5, "attacker", 9, "x")], with_ability=True
    )
    assert (layer.u, layer.v) == ([0.275], [0.125])


def test_casts_of_a_round_without_a_team_round_are_not_counted(tmp_path: Path) -> None:
    tables = build_db.tables()
    tables["casts"] = [
        {"game_id": "g1", "round": r, "t": 5.0, "player_id": "p1", "team_id": build_db.TANGO}
        | {"side": "attacker", "ability": "snake-bite", "slot": "ABILITY_1", "x": 1000.0, "y": 0.0}
        for r in (1, 99)
    ]
    engine = build_db.write(tmp_path / "build.duckdb", tables)
    with engine.connect() as conn:
        args = (conn, maps.rows.kept(conn), "lotus", ["all"])
        (cell,) = maps.position_reads.cast_cells(*args)
        (any_cell,) = maps.position_reads.cast_cells_any(*args)
        (rnd,) = maps.position_reads.cast_rounds(*args)
    engine.dispose()
    assert (cell.n, cell.rounds, any_cell.rounds, rnd.round) == (1, 1, 1, 1)
