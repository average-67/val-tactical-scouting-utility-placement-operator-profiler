from typing import TYPE_CHECKING, Any

import pytest

from support.client import client_of
from support.world import Side, World, three_team_league

if TYPE_CHECKING:
    from fastapi.testclient import TestClient

    from conftest import Save

T = "/api/teams/alpha-esports"
EVENT = "champions-shanghai-2026"
META = "patches-12.05-12.05"
ON_MAP = {"map": "ascent"}
PAIR = {"opponent": "beta"}
META_ROUTES = {
    "overview": {},
    "players": {},
    "habits": {},
    "veto": {},
    "spike": {},
    "flags": {},
    "counters": {},
    "matchup": PAIR,
    "sheet": PAIR,
}
DETAIL_ROUTES = {
    "operator": {},
    "maps/operator": ON_MAP,
    "maps/utility": ON_MAP,
    "maps/fights": ON_MAP,
    "spots": ON_MAP,
}
ROUTES = META_ROUTES | DETAIL_ROUTES
WINDOWS = ["all", "2026", EVENT, META, f"2026~{META}", f"{EVENT}~{META}"]


@pytest.fixture(scope="module")
def client(save: Save) -> TestClient:
    return client_of(save(three_team_league()))


def _get(client: TestClient, path: str, **asked: Any) -> dict[str, Any]:
    found = client.get(f"{T}/{path}", params=asked)
    assert found.status_code == 200, found.text
    return found.json()


@pytest.mark.parametrize("path", ROUTES)
def test_the_default_window_is_the_meta_and_all_games_for_the_detail_routes(
    client: TestClient, path: str
) -> None:
    window = _get(client, path, **ROUTES[path])["window"]
    assert window["key"] == ("all" if path in DETAIL_ROUTES else META)


@pytest.mark.parametrize("path", ROUTES)
@pytest.mark.parametrize("window", WINDOWS)
def test_every_answer_says_what_it_counted(client: TestClient, path: str, window: str) -> None:
    asked = ROUTES[path]
    body = _get(client, path, window=window, **asked)
    whole = _get(client, "filters", window=window, **(ON_MAP if asked == ON_MAP else {}))
    assert (body["window"], body["games"]) == (whole["window"], whole["games"])


@pytest.mark.parametrize("path", DETAIL_ROUTES)
def test_the_games_against_each_opponent_add_up(client: TestClient, path: str) -> None:
    asked = DETAIL_ROUTES[path]
    listed = _get(client, "filters", window="all", **asked)["opponents"]
    each = {o["value"]: _get(client, path, opponent=o["value"], **asked)["games"] for o in listed}
    assert each == {o["value"]: o["detail"] for o in listed}
    assert sum(each.values()) == _get(client, path, **asked)["games"]


@pytest.mark.parametrize("path", ROUTES)
def test_the_contract_declares_every_filter_a_route_takes(client: TestClient, path: str) -> None:
    spec = client.get("/api/openapi.json").json()["paths"][f"/api/teams/{{team}}/{path}"]["get"]
    declared = {p["name"] for p in spec["parameters"]}
    for name in {"gone", "kind", "spot", "how", "player", "side"} - declared:
        refused = client.get(f"{T}/{path}", params=ROUTES[path] | {name: "x"})
        assert refused.json()["params"] == {"field": name, "reason": "filter_not_applicable"}


@pytest.mark.parametrize("path", ["maps/utility", "maps/operator", "spots"])
def test_the_sides_split_the_rows(client: TestClient, path: str) -> None:
    def rows(**cut: str) -> list[Any]:
        body = _get(client, path, map="ascent", **cut)
        found = body["spots"] if path == "spots" else body.get("layer", body)["rows"]
        return sorted(map(str, found))

    assert sorted(rows(side="attacker") + rows(side="defender")) == rows()
    assert rows(side="attacker")
    assert rows(side="defender")


def test_a_cut_keeps_its_rows(client: TestClient) -> None:
    spots = _get(client, "spots", map="ascent", agent="omen")["spots"]
    assert {s["agent"] for s in spots} == {"omen"}
    layer = _get(client, "maps/utility", map="ascent", kind="smoke")
    names = layer["names"]["ability"]
    column = layer["columns"].index("ability")
    assert {names[row[column]] for row in layer["rows"]} == {"dark-cover"}
    holder = _get(client, "operator", agent="jett")
    assert [row["agent"] for row in holder["by_agent"]] == ["jett"]


def test_filters_list_the_windows_the_maps_and_the_names(client: TestClient) -> None:
    body = _get(client, "filters", window="all")
    assert body["games"] == 16
    assert {e["value"] for e in body["events"]} == {"masters-toronto-2026", EVENT}
    assert body["patches"] == [{"value": "12.01", "games": 8}, {"value": "12.05", "games": 8}]
    assert {"patches-12.01-12.05", META, f"2026~{META}"} <= set(body["ranges"])
    assert {m["value"] for m in body["maps"]} == {"ascent", "bind"}
    assert len(body["agents"]) == len(body["players"]) == 5


def test_a_window_of_results_only_has_no_round_detail(save: Save) -> None:
    world = World()
    for number in range(1, 6):
        world.game(Side("a"), Side("b"), number=number, detail=False)
    client = client_of(save(world))
    found = client.get("/api/teams/a/spots", params=ON_MAP)
    assert (found.status_code, found.json()["code"]) == (404, "no_round_detail")
    overview = client.get("/api/teams/a/overview").json()
    assert (overview["window"]["key"], overview["games"]) == ("all", 5)
    veto = client.get("/api/teams/a/veto")
    assert (veto.status_code, veto.json()["code"]) == (404, "not_recorded")
