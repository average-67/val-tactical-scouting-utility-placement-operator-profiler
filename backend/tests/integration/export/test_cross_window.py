# A season minus the sum of its events must never leave one map: here a player and a veto that
# are shown for the season and one event but fall under the floor in the other event.
#
# Cup 2025 (Cid plays g2 and g3 of its Lotus maps g1-g3) and Cup B 2025 (Cid plays g5 only, of
# the Lotus maps g5 and g6): Cid has 3 Lotus maps in the season, 2 in Cup 2025 and 1 in Cup B,
# where he is left out. Cup B has one vetoed series, which the floor leaves out.

import json
from copy import deepcopy
from typing import TYPE_CHECKING, Any

import pytest

from support import build_db
from val_scout.export import build, claims
from val_scout.services import rows

if TYPE_CHECKING:
    from pathlib import Path

EVENT_B = "Cup B 2025"
KEPT = ("g1", "g2", "g3")


def league() -> dict[str, list[dict[str, Any]]]:
    base = build_db.tables()
    out = {
        name: [r for r in found if r.get("game_id", "g1") in KEPT] for name, found in base.items()
    }
    out["series_team"] = [r for r in base["series_team"] if r["series_id"] in {"s1", "s2"}]
    out["vetoes"] = [r for r in base["vetoes"] if r["series_id"] in {"s1", "s2"}]
    cid = {
        name: [r for r in base[name] if r.get("player_id") == "p3"]
        for name in ("loadouts", "rosters")
    }
    for name, found in cid.items():  # Cid also plays g2: a copy of his g3 rows
        out[name] += [r | {"game_id": "g2"} for r in found]
    # Cup B: g5 and g6 copy g1 and g2 as one series s4; Cid plays g5 only
    for new, old in (("g5", "g1"), ("g6", "g2")):
        for name, found in base.items():
            if name in {"series_team", "vetoes"}:
                continue
            out[name] += [
                deepcopy(r)
                | {"game_id": new}
                | ({"series_id": "s4"} if "series_id" in r else {})
                | ({"event": EVENT_B} if "event" in r else {})
                for r in found
                if r.get("game_id") == old
            ]
    for name, found in cid.items():
        out[name] += [r | {"game_id": "g5"} for r in found]
    out["series_team"] += [
        r | {"series_id": "s4", "event": EVENT_B}
        for r in base["series_team"]
        if r["series_id"] == "s1"
    ]
    out["vetoes"] += [r | {"series_id": "s4"} for r in base["vetoes"] if r["series_id"] == "s2"]
    return out


@pytest.fixture
def found(tmp_path: Path) -> list[dict[str, Any]]:
    engine = build_db.write(tmp_path / "build.duckdb", league())
    try:
        with engine.connect() as conn:
            return build._windows_of_teams(conn, build._groups(conn), [])  # noqa: SLF001
    finally:
        engine.dispose()


# the team's answers of one feature by window, as published
def windows(found: list[dict[str, Any]], feature: str) -> dict[str, Any]:
    return {
        r["window"]: json.loads(r["payload"])
        for r in found
        if r["team"] == "tango" and r["feature"] == feature and not r.get("map") and r["payload"]
    }


def test_a_player_cell_cannot_be_subtracted_from_the_season_to_one_map(
    found: list[dict[str, Any]],
) -> None:
    by_window = windows(found, "players")
    season = by_window["2025"]["players"]
    events = [by_window[w]["players"] for w in by_window if w not in {"all", "2025"}]
    for player in season:
        shown = sum(p["maps"]["x"] for ev in events for p in ev if p["name"] == player["name"])
        assert player["maps"]["hidden"] or player["maps"]["x"] - shown != 1, player["name"]


def test_a_veto_cell_cannot_be_subtracted_from_the_season_to_one_series(
    found: list[dict[str, Any]],
) -> None:
    by_window = windows(found, "veto")
    season = by_window["2025"]["maps"]
    events = [by_window[w]["maps"] for w in by_window if w not in {"all", "2025"}]
    for cell in season:
        shown = sum(m["bans"]["n"] for ev in events for m in ev if m["map"] == cell["map"])
        assert cell["bans"]["hidden"] or cell["bans"]["n"] - shown != 1, cell["map"]


# the claim check recounts answers the way the export publishes them, cross-window hiding included
def test_the_claim_recount_settles_across_windows_like_the_export(tmp_path: Path) -> None:
    engine = build_db.write(tmp_path / "build.duckdb", league())
    try:
        with engine.connect() as conn:
            exported = build._windows_of_teams(conn, build._groups(conn), [])  # noqa: SLF001
            recounted = claims.settled(conn, rows.team_ids(conn))
    finally:
        engine.dispose()
    wanted = {
        (r["team"], r["window"], r["feature"], r.get("map", "")): json.loads(str(r["payload"]))
        for r in exported
        if r["payload"] and r["feature"] in {"veto", "operator", "overview", "habits"}
    }
    assert recounted == wanted
