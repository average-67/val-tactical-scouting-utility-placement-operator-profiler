from typing import TYPE_CHECKING

import pytest

from support.client import client_of
from support.urls import WINDOW_OFF

if TYPE_CHECKING:
    from pathlib import Path

    from fastapi.testclient import TestClient


@pytest.fixture(scope="module")
def client(app_db: Path) -> TestClient:
    return client_of(app_db)


@pytest.mark.parametrize(
    "url",
    [
        "/api/teams/alpha/maps/utility",
        f"/api/teams/alpha/players?window={'x' * 61}",
        f"/api/teams/alpha/operator/timing?map={'x' * 41}",
        f"/api/teams/alpha/matchup?opponent={'x' * 41}",
        f"/api/teams/{'x' * 41}/overview",
    ],
)
def test_bad_input_is_422(client: TestClient, url: str) -> None:
    response = client.get(url)
    assert response.status_code == 422, url
    assert (
        "x" * 21 not in response.text or "max_length" in response.text or "at most" in response.text
    )


@pytest.mark.parametrize(
    "url",
    [
        "/api/teams/nope/overview",
        "/api/maps/atlantis/outline",
        "/api/teams/alpha/habits?map=atlantis",
        "/api/teams/alpha/players?map=atlantis",
        "/api/teams/alpha/operator?map=atlantis",
        "/api/teams/alpha/filters?map=atlantis",
        "/api/teams/alpha/spots?map=atlantis",
    ],
)
def test_unknown_thing_is_404_with_a_code(client: TestClient, url: str) -> None:
    response = client.get(url)
    assert response.status_code == 404
    assert response.json()["code"].endswith("_not_found")


@pytest.mark.parametrize(("url", "code"), WINDOW_OFF.items())
def test_window_rules_locally(client: TestClient, url: str, code: int) -> None:
    response = client.get(url)
    assert response.status_code == code, url
    assert response.json()["code"], url
