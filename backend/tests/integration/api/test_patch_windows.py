import json
import shutil
from dataclasses import replace
from typing import TYPE_CHECKING

import duckdb
import pytest

from support.catalog import GAMES, catalog_of
from support.client import client_of
from val_scout.api.app import create_app
from val_scout.api.policy import RequestPolicy
from val_scout.core.errors import NotFound
from val_scout.core.settings import Settings
from val_scout.dao.app_schema import pack
from val_scout.schemas.enums import ErrorCode

if TYPE_CHECKING:
    from pathlib import Path


RANGES = {
    "patches-1.0-1.1": 4,
    "2026~patches-1.0-1.1": 3,
    "cup-2026~patches-1.0-1.1": 2,
}


@pytest.fixture
def policy(tmp_path: Path) -> RequestPolicy:
    games = GAMES | {"alpha": GAMES["alpha"] | RANGES}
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


def _stored(app_db: Path, team: str):  # noqa: ANN202
    app = create_app(replace(Settings.from_env(), app_db=app_db))
    return app.state.catalog.filter_values(team, None)


def test_filters_list_seasons_events_patches_maps_and_opponents(app_db: Path) -> None:
    body = client_of(app_db).get("/api/teams/alpha/filters").json()
    assert {"seasons", "events", "patches", "maps", "agents", "players", "opponents"} <= set(body)
    gone = {"windows", "meta", "unavailable", "sides", "slices", "weapons", "teams_with_maps"}
    assert not gone & set(body)
    for name in ("seasons", "events", "patches", "maps", "agents", "players"):
        assert all(set(v) == {"value", "games"} for v in body[name]), name
    on_map = client_of(app_db).get("/api/teams/alpha/filters", params={"map": "lotus"}).json()
    assert [m["value"] for m in on_map["maps"]] == ["lotus"]


def test_patches_are_single_patches_and_ranges_the_window_keys(app_db: Path) -> None:
    body = client_of(app_db).get("/api/teams/alpha/filters").json()
    patches = [p["value"] for p in body["patches"]]
    assert patches
    assert not any("-" in p for p in patches)
    assert {f"patches-{p}-{p}" for p in patches} <= set(body["ranges"])
    assert body["ranges"] == sorted(set(body["ranges"]))


def test_a_window_has_the_events_name_and_keeps_the_slug_in_its_key(app_db: Path) -> None:
    got = client_of(app_db).get("/api/teams/alpha/overview", params={"window": "cup"}).json()
    assert (got["window"]["key"], got["window"]["event"]) == ("cup", "Cup")


def test_every_listed_window_is_served_by_a_route(app_db: Path) -> None:
    client = client_of(app_db)
    body = client.get("/api/teams/alpha/filters").json()
    keys = [w["value"] for w in (*body["seasons"], *body["events"])]
    for window in [*keys, *body["ranges"]]:
        assert client.get("/api/teams/alpha/overview", params={"window": window}).status_code in {
            200,
            404,
        }
    nope = client.get("/api/teams/alpha/overview", params={"window": "patches-9.9-9.9"})
    assert nope.status_code == 404
    assert nope.json()["code"] == "window_not_found"


@pytest.mark.parametrize("key", ["last-5", "last-10", "last-20"])
def test_a_last_n_key_is_an_unknown_window(policy: RequestPolicy, key: str) -> None:
    with pytest.raises(NotFound) as e:
        policy.filters("alpha", key, None)
    assert e.value.code == ErrorCode.window_not_found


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


def test_filters_list_the_opponents_met_in_the_window(app_db: Path) -> None:
    client = client_of(app_db)
    got = client.get("/api/teams/alpha/filters", params={"window": "all"}).json()
    assert [o["value"] for o in got["opponents"]] == ["beta"]
    on_map = client.get("/api/teams/alpha/filters", params={"window": "all", "map": "lotus"})
    assert [o["value"] for o in on_map.json()["opponents"]] == ["beta"]
    # an event is not cut by opponent, but they met there
    cup = client.get("/api/teams/alpha/filters", params={"window": "cup"}).json()["opponents"]
    whole = got["opponents"][0]
    assert cup == [{"value": "beta", "games": whole["games"], "detail": 0, "by_map": []}]
    assert whole["detail"] == whole["games"]
    history = client.get("/api/teams/alpha/history", params={"opponent": "beta"}).json()
    assert whole["games"] == sum(len(s["games"]) for s in history["matches"])
    default = client.get("/api/teams/alpha/filters").json()
    assert [o["value"] for o in default["opponents"]] == ["beta"]
    refused = client.get("/api/teams/alpha/filters", params={"window": "nope"})
    assert (refused.status_code, refused.json()["code"]) == (404, "window_not_found")


def test_every_alias_answers_as_its_window_and_no_unavailable_key_does(app_db: Path) -> None:
    client = client_of(app_db)
    for team in ("alpha", "beta"):
        body = _stored(app_db, team)
        listed = {w.value for w in body.windows}
        for w in body.windows:
            for alias in w.also:
                got = client.get(f"/api/teams/{team}/overview", params={"window": alias})
                want = client.get(f"/api/teams/{team}/overview", params={"window": w.value})
                assert got.status_code == want.status_code, alias
                # the same maps: equal windows answer with the same counts
                keys = ("maps_played", "rounds")
                assert [got.json().get(k) for k in keys] == [want.json().get(k) for k in keys]
        for u in body.unavailable:
            assert u.value not in listed
            assert u.value not in {a for w in body.windows for a in w.also}
            refused = client.get(f"/api/teams/{team}/overview", params={"window": u.value})
            assert refused.status_code == 404


# the maps (the League app's `slices`) and the value lists, from the stored answers
def test_filters_list_the_maps_and_values(app_db: Path) -> None:
    client = client_of(app_db)
    got = client.get("/api/teams/alpha/filters", params={"window": "all"}).json()
    assert "values" not in got
    assert {m["value"]: m["games"] for m in got["maps"]} == {"lotus": 2, "ascent": 1}
    on_map = client.get("/api/teams/alpha/filters", params={"window": "all", "map": "lotus"})
    assert [m["value"] for m in on_map.json()["maps"]] == ["lotus"]


# the stored {kind, value, played} list is the `agents` and `players` of the answer
def test_the_stored_values_are_split_into_agents_and_players(app_db: Path, tmp_path: Path) -> None:
    copy = tmp_path / "app.duckdb"
    shutil.copy(app_db, copy)
    stored = [
        {"kind": "agent", "value": "jett", "played": 3},
        {"kind": "player", "value": "ace", "played": 2},
    ]
    body = json.dumps({"values": stored, "windows": [], "seasons": [], "events": [], "patches": []})
    con = duckdb.connect(str(copy))
    con.execute(
        "UPDATE answers SET payload = ? WHERE feature = 'filters' AND team = 'alpha' AND map = ''"
        " AND \"window\" = ''",
        [pack(body)],
    )
    con.close()
    got = client_of(copy).get("/api/teams/alpha/filters", params={"window": "all"}).json()
    assert (got["agents"], got["players"]) == (
        [{"value": "jett", "games": 3}],
        [{"value": "ace", "games": 2}],
    )


def test_a_map_the_team_never_played_has_empty_filters(tmp_path: Path) -> None:
    found = catalog_of(tmp_path / "app.duckdb").filter_values("alpha", "lotus")
    assert (found.windows, found.seasons, found.events, found.patches) == ([], [], [], [])


@pytest.mark.parametrize(
    ("key", "kind", "scope"),
    [
        ("all", "all", {}),
        ("2026", "season", {"season": "2026"}),
        ("cup-2026", "event", {"event": "cup-2026"}),
        ("patches-1.0-1.1", "range", {"patches": ["1.0", "1.1"]}),
        ("2026~patches-1.0-1.1", "season_range", {"season": "2026", "patches": ["1.0", "1.1"]}),
        (
            "cup-2026~patches-1.0-1.1",
            "event_range",
            {"event": "cup-2026", "patches": ["1.0", "1.1"]},
        ),
    ],
)
def test_the_window_object_names_its_kind(
    tmp_path: Path, key: str, kind: str, scope: dict[str, str | list[str]]
) -> None:
    got = catalog_of(tmp_path / "app.duckdb").window("alpha", key)
    assert got.model_dump(mode="json") == {
        "season": None,
        "event": None,
        "patches": [],
    } | scope | {"key": key, "kind": kind}


# an alias is a team's own: each team resolves the asked key, not the other's window
def test_a_pair_reads_each_team_in_its_own_window_of_the_key(tmp_path: Path) -> None:
    also = {"alpha": {"all": ["2026"]}, "beta": {"cup": ["2026"]}}
    games = {"alpha": {"all": 4}, "beta": {"all": 6, "cup": 4}}
    policy = RequestPolicy(catalog_of(tmp_path / "app.duckdb", games, also))
    found = policy.matchup("alpha", "beta", "2026")
    assert (found.window, found.opponent_window) == ("all", "cup")
    pair = policy.veto_pair("alpha", "beta", "2026")
    assert (pair.team_window, pair.opponent_window) == ("all", "cup")
