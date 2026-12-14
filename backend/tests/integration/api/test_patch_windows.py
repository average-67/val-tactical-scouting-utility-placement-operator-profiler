# Patch-range window keys on the request path: served keys pass, unserved ones are unknown.

import json
import shutil
from typing import TYPE_CHECKING

import duckdb
import pytest

from support.catalog import GAMES, catalog_of
from support.client import client_of
from val_scout.api.policy import RequestPolicy
from val_scout.core.errors import InvalidInput, NotFound
from val_scout.dao.app_schema import pack
from val_scout.schemas.enums import ErrorCode

if TYPE_CHECKING:
    from pathlib import Path

RANGES = {
    "patches-1.0-1.1": 4,
    "2026~patches-1.0-1.1": 3,
    "cup-2026~patches-1.0-1.1": 2,
}
LAST_WINDOWS = {"last-5": 5, "last-10": 10, "last-20": 20}
LAST = {"team": "beta", "reason": "last_window"}


@pytest.fixture
def policy(tmp_path: Path) -> RequestPolicy:
    games = GAMES | {"alpha": GAMES["alpha"] | RANGES}
    return RequestPolicy(catalog_of(tmp_path / "app.duckdb", games))


@pytest.fixture
def last_policy(tmp_path: Path) -> RequestPolicy:
    games = GAMES | {"alpha": GAMES["alpha"] | LAST_WINDOWS}
    return RequestPolicy(catalog_of(tmp_path / "app.duckdb", games))


@pytest.mark.parametrize("key", list(RANGES))
def test_a_served_range_key_is_a_window(policy: RequestPolicy, key: str) -> None:
    assert policy.filters("alpha", key, None).window == key


@pytest.mark.parametrize("key", ["patches-1.0-1.2", "2025~patches-1.0-1.1", "patches-1.0"])
def test_a_range_key_that_is_not_served_is_an_unknown_window(
    policy: RequestPolicy, key: str
) -> None:
    with pytest.raises(NotFound) as e:
        policy.filters("alpha", key, None)
    assert e.value.code == ErrorCode.window_not_found


def test_a_team_without_the_range_is_unknown_too(policy: RequestPolicy) -> None:
    with pytest.raises(NotFound) as e:
        policy.filters("beta", "patches-1.0-1.1", None)
    assert e.value.code == ErrorCode.window_not_found


def test_filters_list_windows_patches_and_unavailable_ranges(app_db: Path) -> None:
    body = client_of(app_db).get("/api/teams/alpha/filters").json()
    assert {
        "agents",
        "players",
        "sides",
        "slices",
        "weapons",
        "windows",
        "meta",
        "seasons",
        "events",
        "patches",
        "unavailable",
    } <= set(body)
    assert all({"value", "played", "kind"} <= set(w) for w in body["windows"])
    assert all({"patch", "played", "seasons", "events"} <= set(p) for p in body["patches"])
    served = {w["value"] for w in body["windows"]}
    assert not served & {u["value"] for u in body["unavailable"]}
    on_map = client_of(app_db).get("/api/teams/alpha/filters", params={"map": "lotus"}).json()
    assert on_map["unavailable"] == []


def test_every_listed_window_is_served_by_a_route(app_db: Path) -> None:
    client = client_of(app_db)
    body = client.get("/api/teams/alpha/filters").json()
    for w in body["windows"]:
        assert client.get(
            "/api/teams/alpha/overview", params={"window": w["value"]}
        ).status_code in {
            200,
            404,
        }
    nope = client.get("/api/teams/alpha/overview", params={"window": "patches-9.9-9.9"})
    assert nope.status_code == 404
    assert nope.json()["code"] == "window_not_found"


@pytest.mark.parametrize("key", LAST_WINDOWS)
def test_filters_rejects_last_window_for_opponent(last_policy: RequestPolicy, key: str) -> None:
    with pytest.raises(InvalidInput) as e:
        last_policy.filters("alpha", key, "beta")
    assert (e.value.code, e.value.params) == (ErrorCode.invalid_opponent, LAST | {"window": key})


@pytest.mark.parametrize("key", LAST_WINDOWS)
def test_matchup_rejects_last_window(last_policy: RequestPolicy, key: str) -> None:
    with pytest.raises(InvalidInput) as e:
        last_policy.matchup("alpha", "beta", key)
    assert (e.value.code, e.value.params) == (ErrorCode.invalid_opponent, LAST | {"window": key})


@pytest.mark.parametrize("key", LAST_WINDOWS)
def test_veto_pair_rejects_last_window(last_policy: RequestPolicy, key: str) -> None:
    with pytest.raises(InvalidInput) as e:
        last_policy.veto_pair("alpha", "beta", key)
    assert (e.value.code, e.value.params) == (ErrorCode.invalid_opponent, LAST | {"window": key})


# head to head: the other teams with maps in the window, none in a Last N window
def test_teams_with_maps_list_the_teams_an_opponent_check_accepts(
    last_policy: RequestPolicy,
) -> None:
    found = last_policy.catalog.teams_with_maps("alpha", "all")
    assert [(e.team, e.played) for e in found] == [("beta", 5), ("gamma", 3)]
    assert [e.team for e in last_policy.catalog.teams_with_maps("alpha", "2026")] == ["beta"]
    assert last_policy.catalog.teams_with_maps("alpha", "last-5") == []


def test_a_served_last_window_is_a_window_and_an_unserved_one_is_not(
    last_policy: RequestPolicy,
) -> None:
    assert last_policy.filters("alpha", "last-5", None).window == "last-5"
    with pytest.raises(NotFound):
        last_policy.filters("alpha", "last-100", None)


def test_an_alias_key_is_served_as_its_window(tmp_path: Path) -> None:
    also = {"alpha": {"2026": ["cup-2026", "patches-1.0-1.1"], "all": ["2026~patches-1.0-1.1"]}}
    policy = RequestPolicy(catalog_of(tmp_path / "app.duckdb", GAMES, also))
    assert policy.filters("alpha", "patches-1.0-1.1", None).window == "2026"
    assert policy.filters("alpha", "2026~patches-1.0-1.1", None).window == "all"
    assert policy.filters("alpha", "cup-2026", None).window == "cup-2026"  # a window of its own
    assert policy.filters("alpha", "2026", "beta").window == "2026"
    with pytest.raises(NotFound):
        policy.filters("alpha", "patches-9.9-9.9", None)
    with pytest.raises(NotFound):  # an alias of one team is not an alias of another
        policy.filters("beta", "patches-1.0-1.1", None)


def test_filters_list_the_opponents_with_a_slice_in_the_window(app_db: Path) -> None:
    client = client_of(app_db)
    got = client.get("/api/teams/alpha/filters", params={"window": "all"}).json()
    assert [o["team"] for o in got["opponents"]] == ["beta"]
    on_map = client.get("/api/teams/alpha/filters", params={"window": "all", "map": "lotus"})
    assert [o["team"] for o in on_map.json()["opponents"]] == ["beta"]
    assert (
        client.get("/api/teams/alpha/filters", params={"window": "cup"}).json()["opponents"] == []
    )
    default = client.get("/api/teams/alpha/filters").json()
    assert [o["team"] for o in default["opponents"]] == ["beta"]
    refused = client.get("/api/teams/alpha/filters", params={"window": "nope"})
    assert (refused.status_code, refused.json()["code"]) == (404, "window_not_found")


def test_every_alias_answers_as_its_window_and_no_unavailable_key_does(app_db: Path) -> None:
    client = client_of(app_db)
    for team in ("alpha", "beta"):
        body = client.get(f"/api/teams/{team}/filters").json()
        listed = {w["value"] for w in body["windows"]}
        for w in body["windows"]:
            for alias in w["also"]:
                got = client.get(f"/api/teams/{team}/overview", params={"window": alias})
                want = client.get(f"/api/teams/{team}/overview", params={"window": w["value"]})
                assert got.status_code == want.status_code, alias
                # the same maps; a cell the remainder rule hides can differ between equal windows
                keys = ("maps_played", "rounds")
                assert [got.json().get(k) for k in keys] == [want.json().get(k) for k in keys]
        for u in body["unavailable"]:
            assert u["value"] not in listed
            assert u["value"] not in {a for w in body["windows"] for a in w["also"]}
            refused = client.get(f"/api/teams/{team}/overview", params={"window": u["value"]})
            assert refused.status_code == 404


# one shape: sides, slices (the maps), weapons and the value lists, from the stored answers
def test_filters_list_sides_maps_weapons_and_values(app_db: Path) -> None:
    client = client_of(app_db)
    got = client.get("/api/teams/alpha/filters", params={"window": "all"}).json()
    assert "values" not in got
    windows = {w["value"]: w["played"] for w in got["windows"]}
    assert [(s["value"], s["played"]) for s in got["sides"]] == [
        ("attacker", windows["all"]),
        ("defender", windows["all"]),
    ]
    assert {s["value"]: s["played"] for s in got["slices"]} == {"lotus": windows["all"]}
    # every weapon with a stored answer: held x/n, and whether the holder cuts take it
    assert [(w["value"], w["holders"]) for w in got["weapons"]] == [
        ("operator", True),
        ("outlaw", True),
        ("marshal", False),
        ("odin", False),
        ("judge", True),
    ]
    assert all(w["held"]["unit"] == "rounds" for w in got["weapons"])
    on_map = client.get("/api/teams/alpha/filters", params={"window": "all", "map": "lotus"})
    assert [s["value"] for s in on_map.json()["slices"]] == ["lotus"]


# the stored {kind, value, played} list is the `agents` and `players` of the answer
def test_the_stored_values_are_split_into_agents_and_players(app_db: Path, tmp_path: Path) -> None:
    copy = tmp_path / "app.duckdb"
    shutil.copy(app_db, copy)
    stored = [
        {"kind": "agent", "value": "jett", "played": 3},
        {"kind": "player", "value": "ace", "played": 2},
    ]
    body = json.dumps({"values": stored, "windows": []})
    con = duckdb.connect(str(copy))
    con.execute(
        "UPDATE answers SET payload = ? WHERE feature = 'filters' AND team = 'alpha' AND map = ''"
        " AND \"window\" = ''",
        [pack(body)],
    )
    con.close()
    got = client_of(copy).get("/api/teams/alpha/filters", params={"window": "all"}).json()
    assert (got["agents"], got["players"]) == (
        [{"value": "jett", "played": 3}],
        [{"value": "ace", "played": 2}],
    )
