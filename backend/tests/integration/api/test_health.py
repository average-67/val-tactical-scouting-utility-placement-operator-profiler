from typing import TYPE_CHECKING

import pytest

from support.client import client_of, live_of
from support.world import Side, World, three_team_league

if TYPE_CHECKING:
    from fastapi.testclient import TestClient

    from conftest import Save


@pytest.fixture(scope="module")
def client(save: Save) -> TestClient:
    return client_of(save(three_team_league()))


def test_health_carries_counts_and_never_a_date(client: TestClient) -> None:
    assert client.get("/api/health").json() == {
        "status": "ok",
        "data_cut": "Champions Shanghai 2026",
        "teams": 3,
        "played": 24,
    }


def test_a_database_without_games_says_no_data(save: Save) -> None:
    client = client_of(save(World(names={"inactive": "Inactive"})))
    health = client.get("/api/health").json()
    assert (health["status"], health["teams"], health["played"]) == ("no_data", 0, 0)
    assert client.get("/api/teams").json() == []


def test_only_tracked_teams_with_games_are_listed(save: Save) -> None:
    world = World(names={"inactive": "Inactive", "hidden": "Hidden"}, untracked={"hidden"})
    world.game(Side("alpha"), Side("beta"))
    world.game(Side("beta"), Side("hidden"))
    world.game(Side("alpha"), Side("beta"), detail=False)
    client = client_of(save(world))
    teams = client.get("/api/teams").json()
    assert {t["slug"]: (t["games"], t["season"]) for t in teams} == {
        "alpha": (2, 2026),
        "beta": (3, 2026),
    }
    assert client.get("/api/health").json()["teams"] == 2


def test_the_ratings_and_the_veto_book_are_read_before_any_request(client: TestClient) -> None:
    data = live_of(client).current
    kept = {getattr(key[0], "__name__", "") for key in vars(data.answers.store)["_kept"]}
    assert {"games", "ratings", "book"} <= kept


def test_players_carry_their_country_under_their_name(save: Save) -> None:
    world = World(places={("alpha", 0): {"country": "KR", "region": "Korea"}})
    world.game(Side("alpha"), Side("beta"))
    world.handles["alpha", 0] = "Ace"
    found = client_of(save(world)).get("/api/players").json()
    assert found["players"] == {"ace": {"country": "KR", "region": "Korea"}}
