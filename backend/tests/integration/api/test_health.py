from dataclasses import replace
from typing import TYPE_CHECKING

import pytest

from support.catalog import catalog_of
from support.client import client_of
from val_scout.api.app import create_app, warm
from val_scout.core.rules import EXPORT_VERSION
from val_scout.core.settings import Settings
from val_scout.dao.app_schema import metadata
from val_scout.dao.build_store import write

if TYPE_CHECKING:
    from pathlib import Path

    from fastapi.testclient import TestClient


@pytest.fixture(scope="module")
def client(app_db: Path) -> TestClient:
    return client_of(app_db)


def test_same_answer_any_host(client: TestClient) -> None:
    assert client.get("/api/health").json()["status"] == "ok"


def test_health_gives_the_cut_counts_and_export(client: TestClient) -> None:
    assert client.get("/api/health").json() == {
        "status": "ok",
        "data_cut": "Cup",  # an event label, never a date
        "played": 3,
        "teams": 2,
        "export_version": f"v{EXPORT_VERSION}",
    }


def test_app_creation_refuses_a_stale_export(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    path = tmp_path / "app.duckdb"
    catalog = catalog_of(path)
    catalog.engine.dispose()
    monkeypatch.setattr("val_scout.dao.catalog.EXPORT_VERSION", EXPORT_VERSION + 1)

    with pytest.raises(RuntimeError, match=r"re-run.*export"):
        client_of(path)


def test_an_empty_app_database_has_no_data(tmp_path: Path) -> None:
    empty = tmp_path / "app.duckdb"
    write({}, empty, metadata)
    body = client_of(empty).get("/api/health").json()
    assert body == {
        "status": "no_data",
        "data_cut": "",
        "played": 0,
        "teams": 0,
        "export_version": "",
    }


def test_a_missing_accuracy_is_a_clear_404(tmp_path: Path) -> None:
    empty = tmp_path / "app.duckdb"
    write({}, empty, metadata)
    r = client_of(empty).get("/api/accuracy")
    assert (r.status_code, r.json()) == (
        404,
        {"code": "not_found", "params": {"path": "/api/accuracy"}},
    )


def test_warm_reads_the_catalog_before_any_request(app_db: Path) -> None:
    app = create_app(replace(Settings.from_env(), app_db=app_db))
    warm(app)
    assert {"_teams", "_windows", "_aliases", "slugs", "_maps"} <= app.state.catalog.__dict__.keys()


def test_the_server_caps_the_memory_of_its_database(app_db: Path) -> None:
    app = create_app(replace(Settings.from_env(), app_db=app_db))
    with app.state.answers.engine.connect() as db:
        limit = db.exec_driver_sql("select current_setting('memory_limit')").scalar_one()
    assert limit == "244.1 MiB"  # 256 MB
