import json
import logging
import os
from datetime import date
from typing import TYPE_CHECKING
from unittest.mock import Mock

import pytest
from sqlalchemy import func, select

from support import build_db
from support.catalog import catalog_of
from support.grid import make_grid
from val_scout import jobs
from val_scout.cli import main
from val_scout.core.rules import EXPORT_VERSION
from val_scout.dao.build_schema import games
from val_scout.dao.engine import connect
from val_scout.export.build import run
from val_scout.schemas.enums import HabitKey, Side
from val_scout.schemas.evaluation import Evaluation

if TYPE_CHECKING:
    from pathlib import Path


def test_openapi_writes_the_contract_and_check_fails_when_it_is_out_of_date(
    tmp_path: Path, caplog: pytest.LogCaptureFixture
) -> None:
    out = tmp_path / "openapi.json"
    assert main(["openapi", "--check", "--out", str(out)]) == 1
    assert main(["openapi", "--out", str(out)]) == 0
    assert json.loads(out.read_text())["info"]["title"] == "val-scout"
    assert main(["openapi", "--check", "--out", str(out)]) == 0
    out.write_text("{}\n")
    with caplog.at_level(logging.ERROR, logger="val_scout"):
        assert main(["openapi", "--check", "--out", str(out)]) == 1
    assert "out of date" in caplog.text


def test_ingest_writes_the_tables_and_logs_its_report(
    tmp_path: Path, caplog: pytest.LogCaptureFixture
) -> None:
    grid, out = make_grid(tmp_path / "grid"), tmp_path / "b.duckdb"
    with caplog.at_level(logging.INFO, logger="val_scout"):
        assert main(["ingest", "--data", str(grid), "--out", str(out)]) == 0
    engine = connect(out, read_only=True)
    try:
        with engine.connect() as db:
            assert db.execute(select(func.count()).select_from(games)).scalar_one() == 1
    finally:
        engine.dispose()
    assert str(out) in caplog.text
    assert "games:kept" in caplog.text


def test_an_unknown_command_exits_with_usage() -> None:
    with pytest.raises(SystemExit) as stop:
        main(["nope"])
    assert stop.value.code == 2


def test_serve_with_an_older_export_exits(
    tmp_path: Path, capsys: pytest.CaptureFixture[str], monkeypatch: pytest.MonkeyPatch
) -> None:
    path = tmp_path / "app.duckdb"
    catalog_of(path)
    monkeypatch.setattr("val_scout.dao.catalog.EXPORT_VERSION", EXPORT_VERSION + 1)
    assert main(["serve", "--data", str(path)]) == 1
    err = capsys.readouterr().err
    assert err.count("\n") == 1
    assert "export" in err


def test_ingest_refuses_the_deployable_folder(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    backend = tmp_path / "backend"
    data = backend / "data"
    data.mkdir(parents=True)
    alias = tmp_path / "alias"
    alias.symlink_to(data, target_is_directory=True)
    monkeypatch.setattr(jobs, "BACKEND", backend, raising=False)

    monkeypatch.setattr(jobs, "ingest", Mock(side_effect=AssertionError))
    assert main(["ingest", "--out", str(alias / "nested" / "build.duckdb")]) == 1


@pytest.mark.parametrize("alias_kind", ["same", "symlink", "hardlink"])
def test_export_cli_refuses_to_replace_its_build_database(tmp_path: Path, alias_kind: str) -> None:
    build = tmp_path / "build.duckdb"
    build.write_text("synthetic build")
    out = tmp_path / "alias.duckdb"
    if alias_kind == "symlink":
        out.symlink_to(build)
    elif alias_kind == "hardlink":
        os.link(build, out)
    else:
        out = build
    assert main(["export", "--build", str(build), "--out", str(out)]) == 1
    assert build.read_text() == "synthetic build"


def test_export_run_refuses_to_replace_its_build_database(tmp_path: Path) -> None:
    build = tmp_path / "build.duckdb"
    engine = connect(build, read_only=True)
    try:
        with pytest.raises(ValueError, match="build database"):
            run(engine, build, Mock())
    finally:
        engine.dispose()


def test_evaluate_writes_the_markdown_and_the_cache_the_export_reads(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    path, markdown = tmp_path / "build.duckdb", tmp_path / "evaluation.md"
    build_db.write(path).dispose()
    assert main(["evaluate", "--build", str(path), "--markdown", str(markdown)]) == 0
    cached = Evaluation.model_validate_json(jobs.evaluation_path(path).read_text())
    assert [(n.key, n.side) for n in cached.habit_notes][:2] == [
        (HabitKey.pace, Side.attacker),
        (HabitKey.pace, Side.defender),
    ]
    assert "| pace | attacker |" in markdown.read_text()
    # a fresh cache is read, not run again
    monkeypatch.setattr(jobs, "evaluate", Mock(side_effect=AssertionError))
    engine = connect(path, read_only=True)
    try:
        assert jobs.cached_evaluation(path, engine) == cached
        # under another scope the same database is evaluated again
        monkeypatch.setattr(jobs, "SINCE", date(2026, 1, 1))
        with pytest.raises(AssertionError):
            jobs.cached_evaluation(path, engine)
    finally:
        engine.dispose()


def test_evaluate_refuses_to_replace_its_build_database(tmp_path: Path) -> None:
    path = tmp_path / "build.duckdb"
    path.write_text("synthetic build")
    assert main(["evaluate", "--build", str(path), "--markdown", str(path)]) == 1
    assert path.read_text() == "synthetic build"
