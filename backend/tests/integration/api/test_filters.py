from typing import TYPE_CHECKING, Any

import pytest

from support.client import client_of
from support.world import Side, World, three_team_league

if TYPE_CHECKING:
    from fastapi.testclient import TestClient

    from conftest import Save

T = "/api/teams/alpha-esports"
EVENT = "champions-shanghai-2026"
NEWEST = "patches-12.05-12.05"
ON_MAP = {"map": "ascent"}
PAIR = {"opponent": "beta"}
RESULT_ROUTES = {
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
    "maps/positions": ON_MAP,
    "spots": ON_MAP,
}
ROUTES = RESULT_ROUTES | DETAIL_ROUTES
WINDOWS = [
    "all",
    "2026",
    EVENT,
    NEWEST,
    f"2026~{NEWEST}",
    f"{EVENT}~{NEWEST}",
    f"{EVENT},masters-toronto-2026",
]


@pytest.fixture(scope="module")
def client(save: Save) -> TestClient:
    return client_of(save(three_team_league()))


def _get(client: TestClient, path: str, **asked: Any) -> dict[str, Any]:
    found = client.get(f"{T}/{path}", params=asked)
    assert found.status_code == 200, found.text
    return found.json()


@pytest.mark.parametrize("path", ROUTES)
def test_the_default_window_is_every_game(client: TestClient, path: str) -> None:
    window = _get(client, path, **ROUTES[path])["window"]
    assert window == {"key": "all", "seasons": [], "events": [], "patches": []}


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
    assert body["patches"] == [
        {"value": "12.05", "games": 8, "detail": 8},
        {"value": "12.01", "games": 8, "detail": 8},
    ]
    assert {m["value"] for m in body["maps"]} == {"ascent", "bind"}
    assert len(body["agents"]) == len(body["players"]) == 5


def test_events_add_up_and_narrow_the_patches(client: TestClient) -> None:
    events = [e["value"] for e in _get(client, "filters")["events"]]
    assert events == [EVENT, "masters-toronto-2026"]
    both = _get(client, "filters", window=",".join(events))
    each = [_get(client, "filters", window=event) for event in events]
    assert both["games"] == sum(x["games"] for x in each) == 16
    assert both["window"]["key"] == ",".join(sorted(events))
    assert len(both["window"]["events"]) == 2
    assert [[p["value"] for p in x["patches"]] for x in each] == [["12.05"], ["12.01"]]


@pytest.mark.parametrize(
    ("window", "code"),
    [
        ("2026,nope", "window_not_found"),
        ("2026~patches-1.01-12.05", "window_not_found"),
        (f"{EVENT}~patches-12.01-12.01", "no_games_in_window"),
    ],
)
def test_a_window_that_holds_nothing_is_refused(client: TestClient, window: str, code: str) -> None:
    found = client.get(f"{T}/overview", params={"window": window})
    assert (found.status_code, found.json()["code"]) == (404, code)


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
