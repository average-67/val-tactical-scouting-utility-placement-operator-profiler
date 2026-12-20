from typing import TYPE_CHECKING

from support import build_db, synthetic
from val_scout.core.minimaps import cell_of
from val_scout.dao import run_cache
from val_scout.schemas.enums import ComboKind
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


def test_utility_by_time_smoke_marks_and_combos(tmp_path: Path) -> None:
    rows = _tables()
    base = {"game_id": "tg0", "player_id": "t1", "team_id": "T", "slot": "ABILITY_1"} | {
        "x": 1000.0,
        "y": 1000.0,
    }

    def cast(rnd: int, t: float, ability: str) -> dict:
        return base | {"round": rnd, "t": t, "ability": ability, "side": "defender"}

    rows["casts"] = [
        cast(1, 2.0, "flashpoint"),  # round 1: a flash and a wall 2 s apart, a smoke at 12 s
        cast(1, 4.0, "shear"),
        cast(1, 12.0, "cascade"),
        cast(1, 13.0, "cascade"),  # two smokes in 10-15
        cast(2, 30.0, "cascade"),  # round 2: its first smoke after 20 s, by 30 and 45
        cast(3, 50.0, "cascade"),  # round 3: by 45 not, a nanoswarm with no combo
        cast(3, 50.0, "nanoswarm"),
    ]
    engine = build_db.write(tmp_path / "build.duckdb", rows)
    run_cache.clear()
    try:
        with engine.connect() as conn:
            layer = maps.build(conn, "T", "all", synthetic.MAP)
    finally:
        engine.dispose()
        run_cache.clear()
    timed = {(r.start, r.kind): r for r in layer.by_time}
    assert timed[0, "flash"].rounds_with.model_dump() == {"count": 1, "total": 50}
    assert timed[10, "smoke"].rounds_with.count == 1
    two_plus = timed[10, "smoke"].rounds_two_plus
    assert two_plus is not None
    assert two_plus.count == 1
    assert timed[20, "smoke"].rounds_with.count == 1
    assert (40, "smoke") in timed
    assert timed[0, "flash"].rounds_two_plus is None
    assert [(s.seconds, s.rounds.count, s.rounds.total) for s in layer.smoke_by] == [
        (10, 0, 50),
        (20, 1, 50),
        (30, 2, 50),
        (45, 2, 50),
    ]
    # the combos are counted over the rounds with a utility cast (3 here)
    assert {c.combo: (c.rounds.count, c.rounds.total) for c in layer.combos} == {
        ComboKind.flash_wall: (1, 3),
        ComboKind.flash_smoke: (0, 3),
        ComboKind.wall_smoke: (0, 3),
        ComboKind.flash_combo: (1, 3),
        ComboKind.flash_chain: (0, 3),
    }
