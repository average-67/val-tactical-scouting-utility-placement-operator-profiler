# Patch-range window keys on the request path: served keys pass, unserved ones are unknown.

from typing import TYPE_CHECKING

import pytest

from support.catalog import GAMES, catalog_of
from support.client import client_of
from val_scout.api.policy import RequestPolicy
from val_scout.core.errors import NotFound
from val_scout.schemas.enums import ErrorCode

if TYPE_CHECKING:
    from pathlib import Path

RANGES = {
    "patches-1.0-1.1": 4,
    "2026~patches-1.0-1.1": 3,
    "cup-2026~patches-1.0-1.1": 2,
}
LAST_WINDOWS = {"last-5": 5, "last-10": 10, "last-20": 20}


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
    assert {"values", "windows", "meta", "seasons", "events", "patches", "unavailable"} <= set(body)
    assert all({"value", "games", "kind"} <= set(w) for w in body["windows"])
    assert all(set(p) == {"patch", "games"} for p in body["patches"])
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
    with pytest.raises(NotFound) as e:
        last_policy.filters("alpha", key, "beta")
    assert (e.value.code, e.value.params) == (ErrorCode.window_not_found, {"window": key})


@pytest.mark.parametrize("key", LAST_WINDOWS)
def test_matchup_rejects_last_window(last_policy: RequestPolicy, key: str) -> None:
    with pytest.raises(NotFound) as e:
        last_policy.matchup("alpha", "beta", key)
    assert (e.value.code, e.value.params) == (ErrorCode.window_not_found, {"window": key})


@pytest.mark.parametrize("key", LAST_WINDOWS)
def test_veto_pair_rejects_last_window(last_policy: RequestPolicy, key: str) -> None:
    with pytest.raises(NotFound) as e:
        last_policy.veto_pair("alpha", "beta", key)
    assert (e.value.code, e.value.params) == (ErrorCode.window_not_found, {"window": key})


def test_a_served_last_window_is_a_window_and_an_unserved_one_is_not(
    last_policy: RequestPolicy,
) -> None:
    assert last_policy.filters("alpha", "last-5", None).window == "last-5"
    with pytest.raises(NotFound):
        last_policy.filters("alpha", "last-100", None)
