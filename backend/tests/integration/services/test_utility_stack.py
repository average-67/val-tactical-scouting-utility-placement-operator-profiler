from typing import TYPE_CHECKING

from support import build_db, synthetic
from val_scout.core.minimaps import cell_of
from val_scout.dao import run_cache
from val_scout.services import maps, utility_stack

if TYPE_CHECKING:
    from pathlib import Path


def _tables() -> dict:
    rows = synthetic.tables()
    for row in rows["game_team"]:
        row |= {"map": synthetic.MAP, "event": "Cup 2025"}
    for c in rows["casts"]:
        c["slot"] = "ABILITY_1"
    nano = next(c for c in rows["casts"] if c["ability"] == "nanoswarm" and c["team_id"] == "T")
    here = {"game_id": "tg0", "x": 1000.0, "y": 1000.0}
    rows["casts"] += [
        nano | here | {"round": 1, "t": 4.0},  # round 1: 3 placeables in one area
        nano | here | {"round": 1, "t": 5.0},
        nano | here | {"round": 2, "t": 4.0},  # round 2: only 2
        nano | here | {"round": 3, "t": 4.0, "slot": "PASSIVE"},  # a passive is no setup
        nano | here | {"round": 3, "t": 5.0, "slot": "PASSIVE"},
    ]
    return rows


def test_stacked_rounds_and_rounds_per_cell(tmp_path: Path) -> None:
    engine = build_db.write(tmp_path / "build.duckdb", _tables())
    run_cache.clear()
    try:
        with engine.connect() as conn:
            layer = maps.build(conn, "T", "all", synthetic.MAP)
            assert [(s.kind, s.side, s.rounds.count, s.rounds.total) for s in layer.stacked] == [
                ("placeable", "defender", 1, 50)
            ]
            assert layer.stacked[0].area
            # the tested rule counts a round's placeables anywhere: with the turret, rounds 1 and 2
            assert (layer.stacked_rounds.count, layer.stacked_rounds.total) == (2, 50)
            spot = cell_of(synthetic.MAP, 1000.0, 1000.0)
            names = layer.names["ability"]
            cols = layer.columns
            got = {
                (r[0], names[r[cols.index("ability")]]): (r[cols.index("rounds")], r[-2], r[-1])
                for r in layer.rows
            }
            # 40 rounds with a nanoswarm in the cell (edge rounds are elsewhere), of 50 on defense
            assert got[spot, "nanoswarm"] == (40, 50, 40 + 2 + 1 + 2)
            assert utility_stack.build(conn, "O2", "all", synthetic.MAP) == []
    finally:
        engine.dispose()
        run_cache.clear()
