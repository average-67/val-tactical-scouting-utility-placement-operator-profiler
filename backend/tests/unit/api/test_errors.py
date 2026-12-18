from typing import TYPE_CHECKING

import pytest
from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.testclient import TestClient

from val_scout.api.app import contract
from val_scout.api.errors import install_handlers
from val_scout.core.errors import InvalidInput, NotFound
from val_scout.schemas.enums import ErrorCode

if TYPE_CHECKING:
    from pathlib import Path


@pytest.fixture
def client(tmp_path: Path) -> TestClient:
    (tmp_path / "index.html").write_text("<html></html>")
    app = FastAPI()

    @app.get("/api/team/{team}")
    def team_route(team: str) -> None:
        raise NotFound(ErrorCode.team_not_found, team=team)

    @app.get("/api/map")
    def map_(size: int) -> None:
        raise InvalidInput(ErrorCode.map_required, size=size)

    install_handlers(app)
    app.mount("/", StaticFiles(directory=tmp_path, html=True), name="web")
    return TestClient(app)


def test_unknown_team_is_code(client: TestClient) -> None:
    r = client.get("/api/team/nope")
    assert r.status_code == 404
    assert r.json() == {"code": "team_not_found", "params": {"team": "nope"}}


def test_long_input_is_clipped(client: TestClient) -> None:
    assert "x" * 100 not in client.get("/api/team/" + "x" * 5000).text


def test_validation_error_is_code(client: TestClient) -> None:
    r = client.get("/api/map", params={"size": "big"})
    assert r.status_code == 422
    assert r.json() == {
        "code": "invalid_request",
        "params": {"field": "query.size", "reason": "int_parsing"},
    }
    assert client.get("/api/map", params={"size": 3}).status_code == 422


def test_unknown_api_path_is_json_even_with_the_web_app(client: TestClient) -> None:
    r = client.get("/api/nowhere/at/all")
    assert r.status_code == 404
    assert r.json() == {"code": "not_found", "params": {"path": "/api/nowhere/at/all"}}
    assert client.get("/").status_code == 200


def test_spec_has_no_default_validation_schema() -> None:
    spec = contract()
    assert "HTTPValidationError" not in spec["components"]["schemas"]
    assert "ErrorOut" in spec["components"]["schemas"]
    for path in spec["paths"].values():
        for op in path.values():
            assert {"404", "422"} <= set(op["responses"])


def test_wrong_method_on_a_known_path_is_405(client: TestClient) -> None:
    r = client.post("/api/map")
    assert r.status_code == 405
    assert r.json() == {
        "code": "method_not_allowed",
        "params": {"method": "POST", "path": "/api/map"},
    }
