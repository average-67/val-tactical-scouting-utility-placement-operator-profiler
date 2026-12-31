from typing import TYPE_CHECKING, Any

import pytest

from support.client import client_of
from support.world import evaluation_of, three_team_league
from val_scout.core.numbers.evidence import Evidence
from val_scout.schemas.checks.evaluation import ReplayRecord
from val_scout.schemas.enums import VetoAction, VetoVerdict, VetoWho

if TYPE_CHECKING:
    from fastapi.testclient import TestClient

    from conftest import Save

T = "/api/teams/alpha-esports"
KEY = "2026-01-10-alpha-esports-beta"


@pytest.fixture(scope="module")
def client(save: Save) -> TestClient:
    world = three_team_league(days=24)
    step = ReplayRecord(
        key=KEY,
        team="alpha-esports",
        opponent="beta",
        step=1,
        who=VetoWho.team,
        action=VetoAction.ban,
        shown=["haven"],
        played=["haven"],
        verdict=VetoVerdict.habit,
    )
    tested = evaluation_of(protect_best_win_rate=Evidence.repeats)
    world.evaluation = tested.model_copy(update={"replay": [step]})
    return client_of(save(world))


def _matches(client: TestClient) -> list[dict[str, Any]]:
    return client.get(f"{T}/history").json()["matches"]


def test_history_marks_exactly_the_series_that_can_be_replayed(client: TestClient) -> None:
    assert [m["key"] for m in _matches(client) if m["replay"]] == [KEY]
    body = client.get(f"{T}/replay/{KEY}").json()
    assert (body["hit"], body["steps"][0]["who"]) == ({"count": 1, "total": 1}, "team")
    theirs = client.get(f"/api/teams/beta/replay/{KEY}").json()
    assert theirs["steps"][0]["who"] == "opponent"


def test_history_marks_exactly_the_series_that_have_a_review(client: TestClient) -> None:
    marked = {m["key"]: m["review"] for m in _matches(client)}
    assert len(set(marked.values())) == 2
    for key, has in marked.items():
        found = client.get(f"{T}/review/{key}")
        assert found.status_code == (200 if has else 404)
        if has:
            body = found.json()
            assert body["held"]["count"] == sum(line["held"] for line in body["lines"])


def test_an_unknown_series_is_404(client: TestClient) -> None:
    for page in ("replay", "review"):
        found = client.get(f"{T}/{page}/2020-01-01-a-b")
        assert (found.status_code, found.json()["code"]) == (404, "not_found")


def test_accuracy_and_flags_read_the_saved_evaluation(client: TestClient) -> None:
    rows = {r["kind"]: r for r in client.get("/api/accuracy").json()["rows"]}
    assert rows["protect_best_win_rate"]["result"] == "holds_up"
    assert {f["kind"] for f in client.get(f"{T}/flags").json()["flags"]} == {
        "protect_best_win_rate"
    }


def test_without_an_evaluation_there_is_no_accuracy(save: Save) -> None:
    client = client_of(save(three_team_league()))
    assert client.get("/api/accuracy").status_code == 404
    assert client.get(f"{T}/flags").json()["flags"] == []
