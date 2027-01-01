from typing import TYPE_CHECKING

import pytest

from support.client import client_of
from support.world import Side, World

if TYPE_CHECKING:
    from fastapi.testclient import TestClient

    from conftest import Save

KEY = "2026-01-10-a-b"
URL = f"/api/teams/b/matches/{KEY}"


@pytest.fixture(scope="module")
def client(save: Save) -> TestClient:
    world = World()
    world.game(Side("a"), Side("b", buys={2: "eco"}, guns={(3, 0): "operator"}), series="one")
    world.kill(3, 21.4, ("b", 0), ("a", 1), weapon="operator", fell=(0.512, 0.999))
    world.kill(3, 22.0, ("a", 0), ("b", 1), fell=(0.5, 1.2))
    world.cast(3, -4.0, ("a", 1), "recon-bolt", (0.21, 0.31))
    world.spike(3, 40.0, ("a", 4), (0.5, 0.5))
    world.spike(3, 44.0, ("b", 2), (0.5, 0.5), action="defuse_started")
    world.stand(3, ("b", 0), (0.21, 0.31), until=8)
    world.game(Side("b"), Side("a"), series="one", number=2, detail=False)
    return client_of(save(world))


def test_a_map_shows_what_both_teams_bought_each_round(client: TestClient) -> None:
    body = client.get(f"{URL}/1").json()
    assert (body["opponent"], body["map"], body["detail"]) == ("a", "ascent", True)
    assert [r["team"]["kind"] for r in body["rounds"][:3]] == ["pistol", "eco", "full"]
    assert body["rounds"][2]["team"]["guns"] == ["operator", "vandal"]
    assert body["rounds"][1]["opponent"]["kind"] == "full"


def test_a_round_is_played_back_on_a_coarse_grid(client: TestClient) -> None:
    body = client.get(f"{URL}/1/rounds/3").json()
    assert (body["side"], body["winner"], body["length_s"]) == ("defender", "opponent", 44)
    [kill] = body["kills"]
    assert (kill["who"], kill["killer"], kill["victim"], kill["t"]) == ("team", "b-0", "a-1", 21)
    assert (kill["u"], kill["v"]) == (0.5125, 0.9875)
    [cast] = body["casts"]
    assert (cast["who"], cast["t"], cast["u"], cast["v"]) == ("opponent", -4, 0.2125, 0.3125)
    assert [s["act"] for s in body["spike"]] == ["planted", "defuse_started"]
    [path] = body["paths"]
    assert [step["t"] for step in path["steps"]] == [0, 4, 8]


def test_a_map_without_detail_has_no_rounds(client: TestClient) -> None:
    body = client.get(f"{URL}/2").json()
    assert (body["detail"], body["rounds"]) == (False, [])
    found = client.get(f"{URL}/2/rounds/1")
    assert (found.status_code, found.json()["code"]) == (404, "no_round_detail")


def test_an_unknown_map_or_round_is_404(client: TestClient) -> None:
    for path in (f"{URL}/3", "/api/teams/b/matches/nothing/1"):
        found = client.get(path)
        assert (found.status_code, found.json()["code"]) == (404, "no_games_in_window")
    assert client.get(f"{URL}/1/rounds/60").status_code == 404
