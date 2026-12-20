import json
from typing import TYPE_CHECKING

from support.catalog import GAMES
from support.client import client_of
from val_scout.core.evidence import Share
from val_scout.core.rules import EXPORT_VERSION
from val_scout.dao.app_schema import ANSWER_KEY, metadata, pack
from val_scout.dao.build_store import write
from val_scout.schemas.enums import Feature, Side
from val_scout.schemas.review import ReviewLine, ReviewOut, StoredReview

if TYPE_CHECKING:
    from pathlib import Path

    from fastapi.testclient import TestClient

T = "/api/teams/alpha"
KEY = "2025-01-02-alpha-beta"


def _app(tmp_path: Path) -> TestClient:
    line = ReviewLine(
        map="lotus",
        side=Side.attacker,
        ability="trapwire",
        cell=100,
        callout=None,
        history=Share(count=12, total=40),
        held=True,
        league=Share(count=5, total=25),
    )
    found = ReviewOut(
        key=KEY,
        date="2025-01-02",
        opponent="beta",
        held=Share(count=1, total=1),
        league=Share(count=0, total=1),
        lines=[line],
    )
    key = dict.fromkeys(ANSWER_KEY, "") | {
        "feature": Feature.review,
        "team": "alpha",
        "window": "all",
    }
    body = pack(json.dumps(StoredReview(series=[found]).model_dump(mode="json")))
    teams = [(t, t.upper(), t[:3].upper(), "", n["all"], 0, 0) for t, n in GAMES.items()]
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


def test_the_review_index_and_one_series(tmp_path: Path) -> None:
    client = _app(tmp_path)
    index = client.get(f"{T}/review").json()
    assert [(m["key"], m["held"]["count"], m["league"]["total"]) for m in index["matches"]] == [
        (KEY, 1, 1)
    ]
    one = client.get(f"{T}/review", params={"series": KEY}).json()
    assert one["lines"][0]["history"] == {**one["lines"][0]["history"], "count": 12, "total": 40}
    assert one["lines"][0]["held"] is True
    missing = client.get(f"{T}/review", params={"series": "2025-01-03-alpha-beta"})
    assert (missing.status_code, missing.json()["code"]) == (404, "not_found")
    assert client.get("/api/teams/nobody/review").status_code == 404


def test_a_team_without_reviews_is_not_recorded(app_db: Path) -> None:
    got = client_of(app_db).get(f"{T}/review")
    assert (got.status_code, got.json()["code"]) == (404, "not_recorded")
