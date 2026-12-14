import json
from typing import TYPE_CHECKING

import pytest
from sqlalchemy import text

from support import build_db as support_build
from support.export_run import run_export
from val_scout.dao.engine import connect
from val_scout.evaluate.evaluation import evaluate
from val_scout.export import build
from val_scout.export.leak.payload import Finding

if TYPE_CHECKING:
    from collections.abc import Iterator
    from pathlib import Path

    from sqlalchemy import Engine


@pytest.fixture
def synthetic_build_db(shared_db3: Path) -> Iterator[Engine]:
    engine = connect(shared_db3, read_only=True)
    yield engine
    engine.dispose()


def test_export_round_trip(synthetic_build_db: Engine, tmp_path: Path) -> None:
    manifest = run_export(synthetic_build_db, tmp_path / "app.duckdb")
    assert manifest.findings == 0
    assert manifest.answers > 0
    assert (tmp_path / "app.duckdb").is_file()


def test_a_leaking_export_never_reaches_out(
    synthetic_build_db: Engine, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(build, "scan", lambda *_: [Finding("answers", "x", "grid_id")])
    manifest = run_export(synthetic_build_db, tmp_path / "app.duckdb")
    assert manifest.findings == 1
    assert not (tmp_path / "app.duckdb").exists()


# one vetoed series is an answer like any other: its veto and its series record are published
def test_a_veto_over_one_series_is_published(tmp_path: Path) -> None:
    keep = {"g1", "g2"}  # series s1: one series of two maps
    rows = {
        name: [
            r for r in found if r.get("series_id", "s1") == "s1" and r.get("game_id", "g1") in keep
        ]
        for name, found in support_build.tables().items()
    }
    engine = support_build.write(tmp_path / "one.duckdb", rows)
    try:
        with engine.connect() as conn:
            found = build._windows_of_teams(conn, build._groups(conn))  # noqa: SLF001
    finally:
        engine.dispose()
    veto = [r for r in found if r["feature"] == "veto" and r["team"] == "tango"]
    assert veto
    assert all(r["payload"] is not None for r in veto)
    overview = next(r for r in found if r["feature"] == "overview" and r["team"] == "tango")
    assert json.loads(str(overview["payload"]))["record"] == {
        **json.loads(str(overview["payload"]))["record"],
        "n": 1,
        "hidden": False,
    }


# the per-map features in worker processes give the same app database as in one process
def test_workers_give_the_same_answers_as_one_process(
    synthetic_build_db: Engine, tmp_path: Path
) -> None:
    def stored(workers: int) -> list[tuple]:
        out = tmp_path / f"app{workers}.duckdb"
        manifest = run_export(synthetic_build_db, out, workers=workers)
        assert manifest.findings == 0
        app = connect(out, read_only=True)
        try:
            with app.connect() as db:
                return [
                    tuple(row) for row in db.execute(text("SELECT * FROM answers ORDER BY ALL"))
                ]
        finally:
            app.dispose()

    one = stored(1)
    assert any(row[0] == "spots" for row in one)
    assert stored(3) == one


def test_the_repeat_tests_give_the_same_notes_with_workers(synthetic_build_db: Engine) -> None:
    with synthetic_build_db.connect() as conn:
        assert evaluate(conn, 2) == evaluate(conn, 1)
