# `opponent` on the Operator, its timing and the utility map: the maps against that team.

from typing import TYPE_CHECKING

import pytest

from support.client import client_of

if TYPE_CHECKING:
    from pathlib import Path

    from fastapi.testclient import TestClient

T = "/api/teams/alpha"


@pytest.fixture(scope="module")
def client(app_db: Path) -> TestClient:
    return client_of(app_db)


def test_the_operator_against_an_opponent_is_its_own_answer(client: TestClient) -> None:
    whole = client.get(f"{T}/operator", params={"window": "all", "map": "lotus"})
    against = client.get(
        f"{T}/operator", params={"window": "all", "map": "lotus", "opponent": "beta"}
    )
    assert against.status_code == 200
    # the fixture's two teams only play each other: the slice is the window; the league is not
    # sliced, so with an opponent it is counted over the slice's games only (`tiers` carry it too)
    skip = {k for k in whole.json() if k.startswith("league_")} | {"weapons", "tiers"}
    assert {k: v for k, v in against.json().items() if k not in skip} == {
        k: v for k, v in whole.json().items() if k not in skip
    }


def test_the_timing_takes_the_opponent_too(client: TestClient) -> None:
    got = client.get(
        f"{T}/maps/operator", params={"window": "all", "map": "lotus", "opponent": "beta"}
    )
    assert got.status_code in {200, 404}
    assert (
        got.status_code
        == client.get(f"{T}/maps/operator", params={"window": "all", "map": "lotus"}).status_code
    )


def test_an_unsliced_window_or_the_team_itself_is_refused(client: TestClient) -> None:
    event = client.get(f"{T}/operator", params={"window": "cup", "opponent": "beta"})
    assert (event.status_code, event.json()["code"]) == (404, "no_games_in_window")
    itself = client.get(f"{T}/operator", params={"window": "all", "opponent": "alpha"})
    assert (itself.status_code, itself.json()["code"]) == (422, "same_team")
