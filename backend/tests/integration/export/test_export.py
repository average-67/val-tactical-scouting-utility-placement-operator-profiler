import json
import shutil
from typing import TYPE_CHECKING

import pytest
from sqlalchemy import select, text

from support.export_run import run_export
from val_scout.dao.answers import AnswerDao
from val_scout.dao.app import AppDao
from val_scout.dao.app_schema import answers as answers_table
from val_scout.dao.app_schema import pack
from val_scout.dao.catalog import Catalog
from val_scout.dao.engine import connect
from val_scout.export import build as export_build
from val_scout.export.leak.payload import Finding, Known
from val_scout.export.leak.scan import scan
from val_scout.schemas.enums import Feature, Weapon, weapon_feature

if TYPE_CHECKING:
    from pathlib import Path


def test_the_fixture_export_passes_the_leak_scan(app_db: Path, known: Known) -> None:
    app = connect(app_db, read_only=True)
    assert scan(app, known) == []
    with app.connect() as db:
        windows = db.execute(
            text('SELECT DISTINCT "window" FROM catalog_windows ORDER BY 1')
        ).scalars()
        assert list(windows) == ["2025", "all", "cup"]
    assert AnswerDao(app).manifest("rules") == {"cell_cm": 500, "min_cell": 8, "min_games": 2}


@pytest.mark.parametrize("failure", ["finding", "exception"])
def test_failed_export_cleans_its_temp_and_preserves_existing_files(
    shared_db3: Path, tmp_path: Path, monkeypatch: pytest.MonkeyPatch, failure: str
) -> None:
    out = tmp_path / "app.duckdb"
    other = tmp_path / "app.tmp"
    out.write_text("existing app")
    other.write_text("other work")

    def fail_scan(*_args: object) -> list[Finding]:
        if failure == "exception":
            msg = "scan failed"
            raise RuntimeError(msg)
        return [Finding("answers", "synthetic", "leak")]

    monkeypatch.setattr(export_build, "scan", fail_scan)
    build = connect(shared_db3, read_only=True)
    try:
        if failure == "exception":
            with pytest.raises(RuntimeError, match="scan failed"):
                run_export(build, out)
        else:
            assert run_export(build, out).findings == 1
    finally:
        build.dispose()
    assert out.read_text() == "existing app"
    assert other.read_text() == "other work"
    assert set(tmp_path.iterdir()) == {out, other}


def test_a_unit_of_one_map_is_left_out_of_every_level(app_db: Path) -> None:
    app = connect(app_db, read_only=True)
    for name, _, found in AppDao(app).rows():
        assert all(r.get("map") != "ascent" for r in found), name
    with app.connect() as db:
        found = db.execute(text("SELECT DISTINCT map FROM answers WHERE feature = 'habits'"))
        assert {m for (m,) in found} == {"", "lotus"}
        found = db.execute(text("SELECT DISTINCT map FROM answers WHERE feature = 'spots'"))
        assert {m for (m,) in found} == {"lotus"}
    # the overview counts the two kept Lotus maps, not the dropped Ascent one
    overview = AnswerDao(app).get("overview", team="alpha", window="all")
    assert isinstance(overview, dict)
    assert (overview["maps_played"], [m["map"] for m in overview["maps"]]) == (2, ["lotus"])


def test_the_scan_finds_each_kind_of_leak(app_db: Path, known: Known, tmp_path: Path) -> None:
    bad = tmp_path / "bad.duckdb"
    shutil.copy(app_db, bad)
    app = connect(bad, read_only=False)
    overview = AnswerDao(app).get("overview", team="alpha", window="all")
    assert isinstance(overview, dict)
    overview |= {"started_at": "2025-01-01", "note": "p1", "code": "12345"}
    players = AnswerDao(app).get("players", team="alpha", window="all")
    assert isinstance(players, dict)
    players["players"].append({"name": "one", "maps": {"x": 1, "n": 2}, "player_id": "x"})
    layer = AnswerDao(app).get("maps_utility", team="alpha", window="all", map="lotus")
    assert isinstance(layer, dict)
    layer["grid"] = 96
    with app.begin() as db:
        db.execute(text("ALTER TABLE outline ADD COLUMN game_id VARCHAR DEFAULT 'g1'"))
        db.execute(text("INSERT INTO outline (map, i, j, n, maps) VALUES ('x', 1, 1, 3, 1)"))
        db.execute(text("INSERT INTO labels VALUES ('x', 'plant_site', 100, 250, 8, 2)"))
        db.execute(
            text(
                "UPDATE answers SET payload = :p WHERE feature = 'overview' AND team = 'alpha' "
                "AND \"window\" = 'all'"
            ),
            {"p": pack(json.dumps(overview))},
        )
        db.execute(
            text(
                "UPDATE answers SET payload = :p WHERE feature = 'players' AND team = 'alpha' "
                "AND \"window\" = 'all'"
            ),
            {"p": pack(json.dumps(players))},
        )
        db.execute(
            text(
                "UPDATE answers SET payload = :p WHERE feature = 'maps_utility' AND map = 'lotus' "
                "AND \"window\" = 'all' AND team = 'alpha'"
            ),
            {"p": pack(json.dumps(layer))},
        )
    found = {(f.table, f.rule) for f in scan(app, known)}
    app.dispose()
    assert {
        ("outline", "forbidden_column"),
        ("outline", "grid_id"),
        ("outline", "one_game_group"),
        ("outline", "thin_cell"),
        ("labels", "fine_grid"),
        ("answers", "forbidden_column"),
        ("answers", "date"),
        ("answers", "grid_id"),
        ("answers", "fine_grid"),
        ("answers", "one_game_player"),
    } <= found


def test_a_database_exported_by_older_code_stops_at_start(app_db: Path, tmp_path: Path) -> None:
    old = tmp_path / "old.duckdb"
    shutil.copy(app_db, old)
    app = connect(old, read_only=False)
    with app.begin() as db:
        db.execute(text("UPDATE manifest SET value = '1' WHERE key = 'version'"))
    with pytest.raises(RuntimeError, match="re-run `uv run val-scout export`"):
        Catalog(app).teams()
    app.dispose()


def test_empty_answers_are_not_stored(app_db: Path) -> None:
    app = connect(app_db, read_only=True)
    with app.connect() as db:
        assert all(p not in ([], {}) for p in db.execute(select(answers_table.c.payload)).scalars())
    answers = AnswerDao(app)
    for feature in (Feature.operator_timing, Feature.maps_utility, Feature.spots):
        assert answers.get(feature, team="alpha", window="all", map="lotus") is not None
    assert answers.get(Feature.operator, team="alpha", window="all") is not None
    for weapon in (Weapon.outlaw, Weapon.marshal, Weapon.odin, Weapon.judge):
        for base in (Feature.operator, Feature.operator_timing):
            found = answers.get(
                weapon_feature(base, weapon), team="alpha", window="all", map="lotus"
            )
            assert found is not None, (base, weapon)
