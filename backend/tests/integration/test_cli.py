import json
import logging
from typing import TYPE_CHECKING

import pytest
from sqlalchemy import func, select

from support.catalog import catalog_of
from support.grid import make_grid
from val_scout.cli import main
from val_scout.core.rules import EXPORT_VERSION
from val_scout.dao.build_schema import games
from val_scout.dao.engine import connect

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
