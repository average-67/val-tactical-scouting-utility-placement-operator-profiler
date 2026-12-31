from dataclasses import replace
from typing import TYPE_CHECKING, Any

import pytest
from fastapi.testclient import TestClient

from support.client import client_of
from support.world import three_team_league
from val_scout.api.app import create_app
from val_scout.core.settings import Settings

if TYPE_CHECKING:
    from conftest import Save

T = "/api/teams/alpha-esports"


@pytest.fixture(scope="module")
def url(save: Save) -> str:
    return save(three_team_league())


@pytest.fixture(scope="module")
def client(url: str) -> TestClient:
    return client_of(url)


@pytest.mark.parametrize(
    ("path", "status", "body"),
    [
        ("/api/teams/nope/filters", 404, {"code": "team_not_found", "params": {"team": "nope"}}),
        (f"{T}/habits?map=nope", 404, {"code": "map_not_found", "params": {"map": "nope"}}),
        (f"{T}/veto?window=nope", 404, {"code": "window_not_found", "params": {"window": "nope"}}),
        (f"{T}/spots", 422, {"code": "map_required", "params": {}}),
        ("/api/no/such", 404, {"code": "not_found", "params": {"path": "/api/no/such"}}),
        (
            f"{T}/matchup?opponent=alpha-esports",
            422,
            {"code": "same_team", "params": {"team": "alpha-esports"}},
        ),
        (
            f"{T}/spots?map=ascent&side=left",
            422,
            {"code": "invalid_request", "params": {"field": "query.side", "reason": "enum"}},
        ),
        (
            f"{T}/overview?side=attacker",
            422,
            {
                "code": "invalid_request",
                "params": {"field": "side", "reason": "filter_not_applicable"},
            },
        ),
        (
            f"{T}/history?how=held",
            422,
            {"code": "invalid_request", "params": {"field": "how", "reason": "agent_required"}},
        ),
        (
            f"{T}/operator?player=alpha-esports-3",
            404,
            {"code": "no_games_in_window", "params": {"player": "alpha-esports-3"}},
        ),
    ],
)
def test_a_refusal_is_a_code_with_its_params(
    client: TestClient, path: str, status: int, body: dict[str, Any]
) -> None:
    found = client.get(path)
    assert (found.status_code, found.json()) == (status, body)


@pytest.mark.parametrize(
    "path",
    [
        f"{T}/players?window={'x' * 101}",
        f"{T}/maps/operator?map={'x' * 41}",
        f"{T}/matchup?opponent={'x' * 41}",
        f"/api/teams/{'x' * 41}/overview",
    ],
)
def test_long_input_is_refused_and_not_sent_back(client: TestClient, path: str) -> None:
    found = client.get(path)
    assert found.status_code == 422
    assert "x" * 21 not in found.text


@pytest.mark.parametrize("method", ["POST", "OPTIONS", "DELETE"])
def test_a_wrong_method_on_a_known_path_is_405(client: TestClient, method: str) -> None:
    found = client.request(method, "/api/health")
    assert (found.status_code, found.json()) == (
        405,
        {"code": "method_not_allowed", "params": {"method": method, "path": "/api/health"}},
    )


def test_the_password_gate_is_a_code(url: str) -> None:
    gated = create_app(replace(Settings.from_env(), database_url=url, password="sky"))  # noqa: S106
    found = TestClient(gated).get("/api/teams")
    assert (found.status_code, found.json()) == (401, {"code": "unauthorized", "params": {}})
    assert "WWW-Authenticate" in found.headers


def test_the_contract_names_only_our_error_shape(client: TestClient) -> None:
    spec = client.get("/api/openapi.json").json()
    assert "HTTPValidationError" not in spec["components"]["schemas"]
    for path in spec["paths"].values():
        assert all({"404", "422"} <= set(op["responses"]) for op in path.values())
