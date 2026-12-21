# Every route that declares a filter (window, map, opponent) must act on it: a wrong value is
# refused with its own code, a right one picks that value's stored answer. The API has no game
# number or side parameter (sides are inside the answers), so there is nothing to test for them.

from typing import TYPE_CHECKING, Any

import pytest

from support.client import client_of
from val_scout.dao.answers import AnswerDao
from val_scout.dao.engine import connect
from val_scout.schemas.enums import Feature

if TYPE_CHECKING:
    from pathlib import Path

    from fastapi.testclient import TestClient

T = "/api/teams/alpha"
GOOD = {"window": "all", "map": "lotus", "opponent": "beta"}
BAD = {"window": ("nope", "window_not_found"), "map": ("atlantis", "map_not_found")}
STORED = {
    f"{T}/players": Feature.players,
    f"{T}/habits": Feature.habits,
    f"{T}/overview": Feature.overview,
    f"{T}/spike": Feature.spike,
    f"{T}/operator": Feature.operator,
    f"{T}/maps/operator": Feature.operator_timing,
    f"{T}/maps/utility": Feature.maps_utility,
    f"{T}/maps/fights": Feature.maps_fights,
    f"{T}/spots": Feature.spots,
}


@pytest.fixture(scope="module")
def client(app_db: Path) -> TestClient:
    return client_of(app_db)


def declared(client: TestClient) -> list[tuple[str, tuple[str, ...]]]:
    spec: dict[str, Any] = client.get("/openapi.json").json()["paths"]
    found = []
    for path, ops in spec.items():
        names = {p["name"] for op in ops.values() for p in op.get("parameters", [])}
        if mine := tuple(sorted(names & GOOD.keys())):
            found.append((path.replace("{team}", "alpha"), mine))
    return found


def request(client: TestClient, path: str, names: tuple[str, ...], **changes: str) -> Any:
    return client.get(path, params={n: changes.get(n, GOOD[n]) for n in names})


def test_the_contract_lists_the_routes_that_take_filters(client: TestClient) -> None:
    paths = {p for p, _ in declared(client)}
    assert set(STORED) <= paths
    assert {f"{T}/matchup", f"{T}/sheet", f"{T}/veto/plan"} <= paths


def test_every_declared_filter_is_checked(client: TestClient) -> None:
    for path, names in declared(client):
        for name in names:
            if name == "opponent":
                refused = request(client, path, names, opponent="nope")
                assert (refused.status_code, refused.json()["code"]) == (
                    404,
                    "team_not_found",
                ), (path, name)
                continue
            bad, code = BAD[name]
            refused = request(client, path, names, **{name: bad})
            assert (refused.status_code, refused.json()["code"]) == (404, code), (path, name)


def test_a_filter_picks_the_stored_answer_of_its_value(client: TestClient, app_db: Path) -> None:
    engine = connect(app_db, read_only=True)
    answers = AnswerDao(engine)
    for path, feature in STORED.items():
        names = tuple(n for n in ("window", "map") if n in dict(declared(client))[path])
        for window in ("all", "2025", "cup"):
            got = request(client, path, names, window=window)
            key = {"team": "alpha", "window": window} | ({"map": "lotus"} if "map" in names else {})
            assert got.status_code == 200, (path, window)
            # what every 200 adds to the stored answer: window, games, weapons, seen_most
            added = {
                k: got.json()[k]
                for k in ("window", "games", "weapons", "seen_most")
                if k in got.json()
            }
            stored = answers.get(feature, **key)
            assert isinstance(stored, dict), (path, window)
            assert got.json() == stored | added, (path, window)
    engine.dispose()


# the other team is read from the request: swapping the pair swaps the answer
def test_the_opponent_filter_picks_the_other_team(client: TestClient) -> None:
    there = client.get(f"{T}/matchup", params={"opponent": "beta"}).json()
    back = client.get("/api/teams/beta/matchup", params={"opponent": "alpha"}).json()
    assert (there["team"], there["opponent"]) == (back["opponent"], back["team"])
    assert there["team"] != there["opponent"]


@pytest.mark.parametrize(
    ("path", "filters"),
    [
        ("habits", {"opponent": "beta"}),
        ("overview", {"agent": "jett"}),
        ("operator", {"side": "attacker"}),
        ("filters", {"player": "x"}),
        ("history", {"side": "attacker"}),
        ("flags", {"map": "lotus"}),
    ],
)
def test_a_filter_the_route_cannot_apply_is_422(
    client: TestClient, path: str, filters: dict[str, str]
) -> None:
    assert client.get(f"{T}/{path}").status_code == 200
    got = client.get(f"{T}/{path}", params=filters)
    assert got.status_code == 422, got.text
    assert got.json() == {
        "code": "invalid_request",
        "params": {"field": next(iter(filters)), "reason": "filter_not_applicable"},
    }
