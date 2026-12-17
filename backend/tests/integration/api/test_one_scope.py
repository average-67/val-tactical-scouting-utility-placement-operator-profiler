# One scope per answer: every team route defaults to the meta window and says what it counted, the
# filters list only opponents and maps that answer, and a 404 names the cut that emptied it.

import json
import shutil
from typing import TYPE_CHECKING

import duckdb
import pytest

from support.client import client_of
from val_scout.dao.app_schema import pack, unpack
from val_scout.schemas.maps import UtilityLayer
from val_scout.schemas.spots import SpotsOut

if TYPE_CHECKING:
    from pathlib import Path

    from fastapi.testclient import TestClient

T = "/api/teams/alpha"
MAPPED = {"map": "lotus"}
# every team route but the veto plan (it names its two windows), with what it needs besides window
ROUTES = {
    "players": {},
    "veto": {},
    "habits": {},
    "overview": {},
    "operator": {},
    "maps/operator": MAPPED,
    "maps/utility": MAPPED,
    "spots": MAPPED,
    "counters": {},
    "matchup": {"opponent": "beta"},
    "sheet": {"opponent": "beta"},
}


@pytest.fixture(scope="module")
def client(app_db: Path) -> TestClient:
    return client_of(app_db)


# the fixture's teams have no meta window: name the event `cup` alpha's meta window
@pytest.fixture(scope="module")
def meta_client(app_db: Path, tmp_path_factory: pytest.TempPathFactory) -> TestClient:
    copy = tmp_path_factory.mktemp("meta") / "app.duckdb"
    shutil.copy(app_db, copy)
    con = duckdb.connect(str(copy))
    where = "feature = 'filters' AND team = 'alpha' AND \"window\" = '' AND map = ''"
    found = con.execute(f"SELECT payload FROM answers WHERE {where}").fetchone()  # noqa: S608 (fixed text)
    assert found is not None
    body = json.loads(unpack(found[0])) | {
        "meta": {
            "value": "cup",
            "played": 2,
            "kind": "meta",
            "first": None,
            "last": None,
            "thin": True,
        }
    }
    con.execute(f"UPDATE answers SET payload = ? WHERE {where}", [pack(json.dumps(body))])  # noqa: S608 (fixed text)
    con.close()
    return client_of(copy)


NO_CUT = {"side": None, "agent": None, "ability": None, "player": None}


@pytest.mark.parametrize(("path", "params"), ROUTES.items())
def test_every_team_route_defaults_to_the_meta_window(
    meta_client: TestClient, path: str, params: dict[str, str]
) -> None:
    meta = meta_client.get(f"{T}/filters").json()["meta"]["value"]
    got = meta_client.get(f"{T}/{path}", params=params)
    if got.status_code == 200:
        assert got.json()["scope"]["window"] == meta
    else:  # nothing stored there (the fixture has no veto): the 404 names the same window
        assert (got.status_code, got.json()["params"]["window"]) == (404, meta)


@pytest.mark.parametrize(("path", "params"), ROUTES.items())
def test_every_answer_says_what_it_counted(
    client: TestClient, path: str, params: dict[str, str]
) -> None:
    got = client.get(f"{T}/{path}", params={"window": "all"} | params)
    if path == "veto":
        assert got.status_code == 404  # no veto in the fixture
        return
    assert got.status_code == 200, path
    windows = {w["value"]: w["played"] for w in client.get(f"{T}/filters").json()["windows"]}
    on_map = client.get(f"{T}/filters", params=MAPPED).json()["windows"]
    maps = next(w["played"] for w in on_map if w["value"] == "all") if params == MAPPED else None
    assert (
        got.json()["scope"]
        == {
            "window": "all",
            "played": maps or windows["all"],
            "map": params.get("map"),
            "opponent": params.get("opponent"),
        }
        | NO_CUT
    )


def test_a_sliced_answer_counts_the_maps_against_the_opponent(client: TestClient) -> None:
    listed = client.get(f"{T}/filters", params={"window": "all"}).json()["opponents"]
    beta = next(o for o in listed if o["team"] == "beta")
    got = client.get(f"{T}/operator", params={"window": "all", "opponent": "beta"}).json()
    assert (
        got["scope"]
        == {
            "window": "all",
            "played": beta["played"],
            "map": None,
            "opponent": "beta",
        }
        | NO_CUT
    )


def test_the_contract_marks_the_scope_required_on_every_team_answer(client: TestClient) -> None:
    spec = client.get("/openapi.json").json()
    schemas = spec["components"]["schemas"]
    for path in ROUTES:
        ok = spec["paths"][f"/api/teams/{{team}}/{path}"]["get"]["responses"]["200"]
        name = ok["content"]["application/json"]["schema"]["$ref"].rsplit("/", 1)[1]
        assert "scope" in schemas[name]["required"], name
        assert schemas[name]["properties"]["scope"]["$ref"].endswith("/ScopeOut"), name


# every opponent and map /filters lists answers 200; one it does not list does not
@pytest.mark.parametrize("window", ["all", "2025", "cup", None])
def test_every_listed_opponent_and_map_answers(client: TestClient, window: str | None) -> None:
    asked = {"window": window} if window else {}
    body = client.get(f"{T}/filters", params=asked).json()
    for o in body["opponents"]:
        sliced = asked | {"opponent": o["team"]}
        assert client.get(f"{T}/operator", params=sliced).status_code == 200
        for m in o["by_map"]:
            for path in ("operator", "maps/operator", "maps/utility", "spots"):
                got = client.get(f"{T}/{path}", params=sliced | {"map": m["map"]})
                assert got.status_code == 200, (path, o["team"], m["map"])
                assert got.json()["scope"]["played"] == (m["played"] or 0)
    unlisted = {"beta", "gamma"} - {o["team"] for o in body["opponents"]}
    for team in unlisted & {t["slug"] for t in client.get("/api/teams").json()}:
        got = client.get(f"{T}/operator", params=asked | {"opponent": team})
        assert got.status_code in {404, 422}


def test_filters_on_a_map_list_the_maps_against_each_opponent_there(client: TestClient) -> None:
    whole = client.get(f"{T}/filters", params={"window": "all"}).json()["opponents"]
    on_map = client.get(f"{T}/filters", params={"window": "all"} | MAPPED).json()
    expected = [
        {"team": o["team"], "played": m["played"], "by_map": o["by_map"]}
        for o in whole
        for m in o["by_map"]
        if m["map"] == MAPPED["map"]
    ]
    assert on_map["opponents"] == expected
    assert expected  # the fixture's two teams meet on Lotus


def test_the_spots_and_the_utility_map_share_the_opponent(client: TestClient) -> None:
    for extra in ({}, {"opponent": "beta"}):
        params = {"window": "all"} | MAPPED | extra
        spots = client.get(f"{T}/spots", params=params).json()
        layer = client.get(f"{T}/maps/utility", params=params).json()
        assert spots["scope"] == layer["scope"]
        assert "abilities" not in layer


@pytest.mark.parametrize("window", ["all", "2025"])
@pytest.mark.parametrize("opponent", [None, "beta"])
def test_the_spots_say_how_many_casts_the_layer_draws(
    client: TestClient, window: str, opponent: str | None
) -> None:
    params = {"window": window} | MAPPED | ({"opponent": opponent} if opponent else {})
    got = client.get(f"{T}/maps/utility", params=params)
    assert got.status_code == 200
    layer = UtilityLayer.model_validate(got.json())
    ability = layer.columns.index("ability")
    drawn: dict[str, int] = {}
    for r in layer.rows:
        name = layer.names["ability"][r[ability]]
        drawn[name] = drawn.get(name, 0) + r[-1]
    table = SpotsOut.model_validate(client.get(f"{T}/spots", params=params).json()).abilities
    assert table
    assert {a.ability for a in table} >= set(drawn)
    for a in table:
        assert a.drawn == drawn.get(a.ability, 0)
        assert a.uses.hidden or a.drawn <= a.uses.x


# a copy with the Odin on Lotus and the spots against beta on Lotus left out
@pytest.fixture(scope="module")
def emptied(app_db: Path, tmp_path_factory: pytest.TempPathFactory) -> TestClient:
    copy = tmp_path_factory.mktemp("emptied") / "app.duckdb"
    shutil.copy(app_db, copy)
    con = duckdb.connect(str(copy))
    key = 'feature = ? AND team = ? AND "window" = ? AND opponent = ? AND map = ?'
    for row in (
        ("operator_odin", "alpha", "all", "", "lotus"),
        ("spots", "alpha", "all", "beta", "lotus"),
    ):
        con.execute(f"DELETE FROM answers WHERE {key}", list(row))  # noqa: S608 (fixed text)
    con.close()
    return client_of(copy)


@pytest.mark.parametrize(
    ("path", "params", "code", "named"),
    [
        (
            "operator",
            {"window": "all", "map": "lotus", "weapon": "odin"},
            "no_games_in_window",
            {"map": "lotus", "weapon": "odin"},
        ),
        (
            "spots",
            {"window": "all", "map": "lotus", "opponent": "beta"},
            "no_games_in_window",
            {"map": "lotus", "opponent": "beta"},
        ),
        (
            "operator",
            {"window": "cup", "opponent": "beta"},
            "no_games_in_window",
            {"opponent": "beta"},
        ),
        ("overview", {"window": "2025"}, None, {}),
    ],
)
def test_a_404_names_the_cut_that_emptied_it(
    emptied: TestClient, path: str, params: dict[str, str], code: str | None, named: dict
) -> None:
    got = emptied.get(f"{T}/{path}", params=params)
    if code is None:  # nothing cut, nothing named: the answer is there
        assert got.status_code == 200
        return
    window = params["window"]
    assert got.status_code == 404
    assert got.json() == {"code": code, "params": {"team": "alpha", "window": window} | named}


# Head to head: every team with maps in the window is listed with them, and only those pass the
# opponent check
@pytest.mark.parametrize("window", ["all", "2025", "cup", None])
def test_filters_list_every_team_with_maps_in_the_window(
    client: TestClient, window: str | None
) -> None:
    asked = {"window": window} if window else {}
    body = client.get(f"{T}/filters", params=asked).json()
    chosen = window or client.get(f"{T}/overview").json()["scope"]["window"]
    listed = {e["team"]: e["played"] for e in body["teams_with_maps"]}
    assert "alpha" not in listed
    for team in {t["slug"] for t in client.get("/api/teams").json()} - {"alpha"}:
        theirs = client.get(f"/api/teams/{team}/filters").json()["windows"]
        maps = next((w["played"] for w in theirs if w["value"] == chosen), 0)
        assert listed.get(team, 0) == maps, team
        got = client.get(f"{T}/matchup", params={"window": chosen, "opponent": team})
        assert (got.status_code == 422) == (team not in listed), team
    assert listed  # the fixture's teams share every window


# the Match report without an opponent: the same pages without the counters aimed at one
def test_the_sheet_without_an_opponent_drops_only_the_counters(client: TestClient) -> None:
    alone = client.get(f"{T}/sheet", params={"window": "all"})
    assert alone.status_code == 200
    paired = client.get(f"{T}/sheet", params={"window": "all", "opponent": "beta"}).json()
    body = alone.json()
    assert all(m["counters"] == [] for m in body["maps"])
    without = [m | {"counters": []} for m in paired["maps"]]
    assert body | {"scope": 0} == paired | {"maps": without, "scope": 0}
    assert body["scope"]["opponent"] is None


def test_filters_say_what_they_counted(client: TestClient) -> None:
    got = client.get(f"{T}/filters", params={"window": "all"} | MAPPED).json()
    on_map = next(w["played"] for w in got["windows"] if w["value"] == "all")
    assert (
        got["scope"]
        == {
            "window": "all",
            "played": on_map,
            "map": "lotus",
            "opponent": None,
        }
        | NO_CUT
    )
