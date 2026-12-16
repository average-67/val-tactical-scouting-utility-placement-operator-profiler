import json
from typing import TYPE_CHECKING

import pytest

from support.catalog import GAMES
from support.client import client_of
from val_scout.core.evidence import Evidence, Rate
from val_scout.core.rules import EXPORT_VERSION
from val_scout.dao.app_schema import ANSWER_KEY, metadata, pack
from val_scout.dao.build_store import write
from val_scout.schemas.enums import Feature, Unit
from val_scout.schemas.replay import ReplayOut, StoredReplay

if TYPE_CHECKING:
    from pathlib import Path

    from fastapi.testclient import TestClient

T = "/api/teams/alpha"


@pytest.fixture(scope="module")
def local(app_db: Path) -> TestClient:
    return client_of(app_db)


def test_the_history_lists_series_newest_first_with_a_marker_and_the_scope(
    local: TestClient,
) -> None:
    body = local.get(f"{T}/history").json()
    assert (body["evidence"], body["scope"]["window"]) == ("history", "all")
    dates = [m["date"] for m in body["matches"]]
    assert dates == sorted(dates, reverse=True)
    assert body["record"]["n"] == sum(len(m["maps"]) for m in body["matches"])
    assert body["series_record"]["n"] == len(body["matches"])
    assert all(m["score"]["unit"] == "maps" for m in body["matches"])


def test_a_series_key_names_the_date_and_both_teams(local: TestClient) -> None:
    body = local.get(f"{T}/history").json()
    for m in body["matches"]:
        assert m["key"].startswith(m["date"])
        assert m["key"].endswith("-".join(sorted(["alpha", m["opponent"]])))


def test_the_opponent_map_and_window_cuts(local: TestClient) -> None:
    everything = local.get(f"{T}/history").json()
    only = local.get(f"{T}/history", params={"opponent": "beta"}).json()
    assert {m["opponent"] for m in only["matches"]} == {"beta"}
    assert only["record"]["n"] <= everything["record"]["n"]
    on_map = local.get(f"{T}/history", params={"map": "lotus"}).json()
    assert {x["map"] for m in on_map["matches"] for x in m["maps"]} <= {"lotus"}
    assert on_map["scope"]["map"] == "lotus"
    season = local.get(f"{T}/history", params={"window": "2025"}).json()
    assert season["scope"]["window"] == "2025"
    assert season["record"]["n"] <= everything["record"]["n"]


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
    got = local.get(f"{T}/replay")
    assert (got.status_code, got.json()["code"]) == (404, "not_recorded")


def _replay_app(tmp_path: Path) -> TestClient:
    found = ReplayOut(
        evidence=Evidence.history,
        key="2025-01-02-alpha-beta",
        date="2025-01-02",
        opponent="beta",
        hit=Rate(x=0, n=0, unit=Unit.steps),
        steps=[],
    )
    key = dict.fromkeys(ANSWER_KEY, "") | {
        "feature": Feature.replay,
        "team": "alpha",
        "window": "all",
    }
    body = pack(json.dumps(StoredReplay(series=[found]).model_dump(mode="json")))
    teams = [(t, t.upper(), t[:3].upper(), "", n["all"], 0, 0, 0) for t, n in GAMES.items()]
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


def test_the_replay_index_and_one_series(tmp_path: Path) -> None:
    client = _replay_app(tmp_path)
    index = client.get(f"{T}/replay").json()
    assert [(m["key"], m["opponent"]) for m in index["matches"]] == [
        ("2025-01-02-alpha-beta", "beta")
    ]
    one = client.get(f"{T}/replay", params={"series": "2025-01-02-alpha-beta"}).json()
    assert (one["key"], one["evidence"]) == ("2025-01-02-alpha-beta", "history")
    missing = client.get(f"{T}/replay", params={"series": "2025-01-03-alpha-beta"})
    assert (missing.status_code, missing.json()["code"]) == (404, "not_found")
    assert client.get("/api/teams/nobody/replay").status_code == 404
