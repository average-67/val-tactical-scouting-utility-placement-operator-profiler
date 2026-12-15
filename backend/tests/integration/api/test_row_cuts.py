# `side`, `agent`, `ability` and `player` keep stored rows, on the routes that have them.
# The subsetting itself is tested on rows in tests/unit/services/test_cuts.py; the fixture league
# has no spots or cells, so the spots and the utility layer are checked for what they accept.

from typing import TYPE_CHECKING

import pytest

from support import build_db, site_league
from support.client import client_of
from support.export_run import run_export
from val_scout.dao.engine import connect

if TYPE_CHECKING:
    from fastapi.testclient import TestClient

T = "/api/teams/tango"
LOTUS = {"map": "lotus", "window": "all"}


@pytest.fixture(scope="module")
def client(tmp_path_factory: pytest.TempPathFactory) -> TestClient:
    root = tmp_path_factory.mktemp("row-cuts")
    build_db.write(root / "build.duckdb", site_league.tables()).dispose()
    build = connect(root / "build.duckdb", read_only=False)
    try:
        manifest = run_export(build, root / "app.duckdb")
    finally:
        build.dispose()
    assert manifest.issues == ()
    return client_of(root / "app.duckdb")


# the cuts each route declares: only the ones it has rows for
DECLARED = {
    "spots": {"side", "agent", "ability", "player"},
    "maps/utility": {"side", "agent", "ability"},
    "maps/operator": {"side"},
    "maps/site-read": {"side"},
    "operator": {"agent", "player"},
    "players": set(),
    "habits": {"side"},
    "overview": set(),
    "veto": set(),
}
CUTS = {"side", "agent", "ability", "player", "opponent"}


def test_a_route_declares_only_the_cuts_it_serves(client: TestClient) -> None:
    spec = client.get("/openapi.json").json()["paths"]
    for path, cuts in DECLARED.items():
        got = {p["name"] for p in spec[f"/api/teams/{{team}}/{path}"]["get"]["parameters"]}
        assert got & CUTS - {"opponent"} == cuts, path
        assert ("opponent" in got) == (
            path in {"spots", "maps/utility", "maps/operator", "operator"}
        )


def bad_side(client: TestClient) -> None:
    got = client.get(f"{T}/spots", params=LOTUS | {"side": "middle"})
    assert (got.status_code, got.json()["code"]) == (422, "invalid_request")


def test_spots_and_the_utility_layer_take_the_cuts(client: TestClient) -> None:
    for path in ("spots", "maps/utility"):
        for cut in ({"side": "attacker"}, {"agent": "sova"}, {"ability": "x"}):
            assert client.get(f"{T}/{path}", params=LOTUS | cut).status_code == 200, (path, cut)
    assert client.get(f"{T}/spots", params=LOTUS | {"player": "p"}).status_code == 200
    bad_side(client)


def test_the_operator_layer_is_cut_by_side_only(client: TestClient) -> None:
    whole = client.get(f"{T}/maps/operator", params=LOTUS).json()
    assert whole["windows"]
    attack = client.get(f"{T}/maps/operator", params=LOTUS | {"side": "attacker"}).json()
    assert (attack["windows"], attack["league"]) == ([], [])
    defend = client.get(f"{T}/maps/operator", params=LOTUS | {"side": "defender"}).json()
    assert defend["windows"] == whole["windows"]


def test_the_operator_page_is_cut_to_one_player_or_agent(client: TestClient) -> None:
    whole = client.get(f"{T}/operator", params={"window": "all"}).json()
    player = whole["by_player"][0]
    got = client.get(f"{T}/operator", params={"window": "all", "player": player["player"]}).json()
    assert got["by_player"] == [player]
    assert (got["hold"], got["won_with"], got["by_buy"]) == (
        player["hold"],
        player["won_with"],
        player["by_buy"],
    )
    assert (got["main_holder"], got["by_map"], got["changes_hands"]) == (player["player"], [], None)
    agent = whole["by_agent"][0]
    got = client.get(f"{T}/operator", params={"window": "all", "agent": agent["agent"]}).json()
    assert (got["by_agent"], got["hold"]) == ([agent], agent["hold"])


def test_a_holder_cut_is_refused_without_a_block_and_when_unknown(client: TestClient) -> None:
    got = client.get(f"{T}/operator", params={"window": "all", "weapon": "odin", "player": "x"})
    assert (got.status_code, got.json()["code"]) == (422, "invalid_request")
    got = client.get(f"{T}/operator", params={"window": "all", "agent": "x", "player": "y"})
    assert got.status_code == 422
    got = client.get(f"{T}/operator", params={"window": "all", "player": "nobody"})
    assert (got.status_code, got.json()["code"]) == (404, "no_games_in_window")


def test_habits_are_cut_by_side(client: TestClient) -> None:
    whole = client.get(f"{T}/habits", params={"window": "all"}).json()["habits"]
    assert {h["side"] for h in whole} >= {"attacker", "defender", None}
    for side in ("attacker", "defender"):
        got = client.get(f"{T}/habits", params={"window": "all", "side": side}).json()["habits"]
        assert got == [h for h in whole if h["side"] == side]
        assert got


def test_the_site_read_is_of_attackers(client: TestClient) -> None:
    whole = client.get(f"{T}/maps/site-read", params=LOTUS).json()
    assert whole["cells"]
    same = client.get(f"{T}/maps/site-read", params=LOTUS | {"side": "attacker"}).json()
    assert same == whole | {"scope": same["scope"]}
    assert same["scope"]["side"] == "attacker"
    other = client.get(f"{T}/maps/site-read", params=LOTUS | {"side": "defender"}).json()
    assert (other["cells"], other["league"]) == ([], [])


def test_a_cut_is_echoed_in_the_scope(client: TestClient) -> None:
    got = client.get(f"{T}/spots", params=LOTUS | {"side": "attacker", "agent": "sova"}).json()
    assert {k: got["scope"][k] for k in ("side", "agent", "ability", "player")} == {
        "side": "attacker",
        "agent": "sova",
        "ability": None,
        "player": None,
    }
    assert (
        client.get(f"{T}/habits", params=LOTUS | {"side": "defender"}).json()["scope"]["side"]
        == "defender"
    )
