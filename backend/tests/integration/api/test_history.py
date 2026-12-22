import json
from typing import TYPE_CHECKING

import pytest

from support.catalog import GAMES
from support.client import client_of
from val_scout.core.evidence import Share
from val_scout.core.rules import EXPORT_VERSION
from val_scout.dao.app_schema import ANSWER_KEY, metadata, pack
from val_scout.dao.build_store import write
from val_scout.schemas.enums import Feature
from val_scout.schemas.replay import ReplayOut, StoredReplay

if TYPE_CHECKING:
    from pathlib import Path

    from fastapi.testclient import TestClient

T = "/api/teams/alpha"


@pytest.fixture(scope="module")
def local(app_db: Path) -> TestClient:
    return client_of(app_db)


def test_the_history_lists_series_newest_first_and_the_window(
    local: TestClient,
) -> None:
    body = local.get(f"{T}/history").json()
    assert body["window"]["key"] == "all"
    dates = [m["date"] for m in body["matches"]]
    assert dates == sorted(dates, reverse=True)
    assert body["record"]["total"] == sum(len(m["games"]) for m in body["matches"])
    assert body["series_record"]["total"] == len(body["matches"])


def test_a_series_key_names_the_date_and_both_teams(local: TestClient) -> None:
    body = local.get(f"{T}/history").json()
    for m in body["matches"]:
        assert m["key"].startswith(m["date"])
        assert m["key"].endswith("-".join(sorted(["alpha", m["opponent"]])))


def test_the_opponent_map_and_window_cuts(local: TestClient) -> None:
    everything = local.get(f"{T}/history").json()
    only = local.get(f"{T}/history", params={"opponent": "beta"}).json()
    assert {m["opponent"] for m in only["matches"]} == {"beta"}
    assert only["record"]["total"] <= everything["record"]["total"]
    on_map = local.get(f"{T}/history", params={"map": "lotus"}).json()
    assert {x["map"] for m in on_map["matches"] for x in m["games"]} <= {"lotus"}
    season = local.get(f"{T}/history", params={"window": "2025"}).json()
    assert season["window"]["key"] == "2025"
    assert season["record"]["total"] <= everything["record"]["total"]


def test_the_history_refuses_what_it_cannot_cut(local: TestClient) -> None:
    assert local.get(f"{T}/history", params={"opponent": "nobody"}).status_code == 404
    assert local.get(f"{T}/history", params={"opponent": "alpha"}).status_code == 422
    assert local.get(f"{T}/history", params={"map": "nope"}).status_code == 404
    assert local.get(f"{T}/history", params={"window": "nope"}).status_code == 404
    assert local.get("/api/teams/nobody/history").status_code == 404


def test_no_internal_id_is_served(local: TestClient) -> None:
    text = local.get(f"{T}/history").text
    assert "game_id" not in text
    assert "series_id" not in text
    assert "player_id" not in text


def test_a_team_without_a_recorded_veto_has_no_replay(local: TestClient) -> None:
    got = local.get(f"{T}/replay/2025-01-02-alpha-beta")
    assert (got.status_code, got.json()["code"]) == (404, "not_recorded")


def _replay_app(tmp_path: Path) -> TestClient:
    found = ReplayOut(
        key="2025-01-02-alpha-beta",
        date="2025-01-02",
        opponent="beta",
        hit=Share(count=0, total=0),
        steps=[],
    )
    key = dict.fromkeys(ANSWER_KEY, "") | {
        "feature": Feature.replay,
        "team": "alpha",
        "window": "all",
    }
    body = pack(json.dumps(StoredReplay(series=[found]).model_dump(mode="json")))
    teams = [(t, t.upper(), t[:3].upper(), "", n["all"], 0, 0, None, 0) for t, n in GAMES.items()]
    windows = [(t, w, n) for t, by_window in GAMES.items() for w, n in by_window.items()]
    path = tmp_path / "app.duckdb"
    write(
        {
            "catalog_teams": teams,
            "catalog_windows": windows,
            "answers": [(*key.values(), body)],
            "manifest": [("version", json.dumps(EXPORT_VERSION))],
        },
        path,
        metadata,
    )
    return client_of(path)


def test_one_series_is_replayed_by_its_key(tmp_path: Path) -> None:
    client = _replay_app(tmp_path)
    one = client.get(f"{T}/replay/2025-01-02-alpha-beta").json()
    assert (one["key"], one["opponent"]) == ("2025-01-02-alpha-beta", "beta")
    missing = client.get(f"{T}/replay/2025-01-03-alpha-beta")
    assert (missing.status_code, missing.json()["code"]) == (404, "not_found")
    assert client.get("/api/teams/nobody/replay/2025-01-02-alpha-beta").status_code == 404


def test_a_spot_or_ability_cut_needs_a_map_and_keeps_the_games_of_the_row(
    local: TestClient,
) -> None:
    for cut in ({"spot": 5}, {"ability": "x"}):
        got = local.get(f"{T}/history", params=cut)
        assert (got.status_code, got.json()["code"]) == (422, "map_required")
    spots = local.get(f"{T}/spots", params={"map": "lotus"}).json()
    row = next((a for a in spots["abilities"] if a["games"]), None)
    assert row is not None
    got = local.get(f"{T}/history", params={"map": "lotus", "ability": row["ability"]}).json()
    refs = {(g["date"], g["opponent"], g["game_number"]) for g in row["games"]}
    shown = {
        (x["date"], m["opponent"], x["game_number"]) for m in got["matches"] for x in m["games"]
    }
    assert shown == refs
    assert local.get(f"{T}/history", params={"map": "lotus", "spot": -1}).status_code == 422


def test_how_keeps_the_maps_the_team_played_or_held_on_the_agent(local: TestClient) -> None:
    every = [x for m in local.get(f"{T}/history").json()["matches"] for x in m["games"]]
    theirs = next(a for x in every for a in x["their_agents"])
    either = local.get(f"{T}/history", params={"agent": theirs}).json()
    played = local.get(f"{T}/history", params={"agent": theirs, "how": "played"}).json()
    assert played["record"]["total"] == sum(theirs in x["agents"] for x in every)
    assert either["record"]["total"] >= played["record"]["total"]
    for h in local.get(f"{T}/operator").json()["last_holder"]:
        held = local.get(f"{T}/history", params={"agent": h["agent"], "how": "held"}).json()
        assert held["record"]["total"] == h["maps"]["count"]


def test_how_needs_an_agent_and_a_weapon_needs_held(local: TestClient) -> None:
    for cut, field, reason in (
        ({"how": "played"}, "how", "agent_required"),
        ({"agent": "jett", "how": "played", "weapon": "odin"}, "weapon", "held_required"),
    ):
        got = local.get(f"{T}/history", params=cut)
        assert (got.status_code, got.json()) == (
            422,
            {"code": "invalid_request", "params": {"field": field, "reason": reason}},
        )
    assert local.get(f"{T}/history", params={"agent": "jett", "how": "x"}).status_code == 422
