from typing import TYPE_CHECKING, Any

import pytest

from support.client import client_of
from support.world import WON, three_team_league

if TYPE_CHECKING:
    from fastapi.testclient import TestClient

    from conftest import Save

URL = "/api/teams/alpha-esports/history"


@pytest.fixture(scope="module")
def client(save: Save) -> TestClient:
    return client_of(save(three_team_league()))


def _get(client: TestClient, **params: Any) -> Any:
    found = client.get(URL, params=params)
    assert found.status_code == 200, found.text
    return found.json()


def _maps(body: dict[str, Any]) -> list[dict[str, Any]]:
    return [g for m in body["matches"] for g in m["games"]]


def test_series_are_listed_newest_first_with_their_scores(client: TestClient) -> None:
    body = _get(client)
    assert (body["games"], body["record"]["total"], len(body["matches"])) == (16, 16, 8)
    decided = [m for m in body["matches"] if m["won"] is not None]
    assert body["series_record"]["total"] == len(decided) < 8
    dates = [m["date"] for m in body["matches"]]
    assert dates == sorted(dates, reverse=True)
    for m in body["matches"]:
        assert m["score"] == {"count": sum(g["won"] for g in m["games"]), "total": 2}
    first = body["matches"][-1]
    assert (first["stage"], first["best_of"]) == ("Playoffs", 3)
    assert (first["key"], first["event"]) == (
        "2026-01-10-alpha-esports-beta",
        "Masters Toronto 2026",
    )


def test_a_map_carries_its_rounds_players_and_veto(client: TestClient) -> None:
    match = _get(client)["matches"][-1]
    game = match["games"][0]
    assert (game["map"], game["picked_by"], game["score"]["total"]) == (
        "ascent",
        "team",
        len(WON),
    )
    assert [r["number"] for r in game["rounds"]] == list(range(1, len(WON) + 1))
    assert {r["side"] for r in game["rounds"][:12]} == {"attacker"}
    assert game["agents"] == ["jett", "killjoy", "omen", "raze", "sova"]
    assert [(s["who"], s["kind"], s["map"]) for s in match["veto"][:3]] == [
        ("team", "ban", "haven"),
        ("opponent", "ban", "lotus"),
        ("team", "pick", "ascent"),
    ]


def test_cuts_keep_the_maps_that_match(client: TestClient) -> None:
    whole = _maps(_get(client))
    assert len(_maps(_get(client, map="ascent"))) == 8 == len(whole) / 2
    beta, gamma = (_get(client, opponent=o)["record"]["total"] for o in ("beta", "gamma"))
    assert beta + gamma == 16
    assert len(_maps(_get(client, agent="jett", how="held"))) == len(
        _maps(_get(client, agent="jett", how="held", weapon="operator"))
    )
    assert _get(client, agent="viper")["matches"] == []


def test_a_spot_row_lists_the_maps_it_was_counted_on(client: TestClient) -> None:
    spots = client.get("/api/teams/alpha-esports/spots?map=ascent").json()["spots"]
    spot = next(s for s in spots if s["ability"] == "recon-bolt")
    found = _get(client, map="ascent", spot=spot["cell"], ability="recon-bolt")
    dates = {g["date"] for g in _maps(found)}
    assert dates == {g["date"] for g in spot["games"]}
    alone = client.get(URL, params={"spot": spot["cell"]})
    assert (alone.status_code, alone.json()["code"]) == (422, "map_required")
