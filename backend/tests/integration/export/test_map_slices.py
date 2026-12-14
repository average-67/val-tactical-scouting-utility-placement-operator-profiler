# The players and Operator answers on one map. The maps of a window add up to the window, so a
# slice that leaves one round or map by subtraction (from the all-maps answer or the other maps)
# must be hidden, like a season minus its events.
#
# Lotus: g1-g3 (s1: g1 and g2, s2: g3); Bind: g5 and g6 (s4), copies of g1 and g2. Cid plays g2
# and g3 on Lotus, and g5 on Bind only. g6 has no first duel: Tango's holder duels are 3 on Lotus,
# 1 on Bind (hidden as one game), 4 in all.

import json
from copy import deepcopy
from typing import Any

import pytest

from support import build_db
from support.build_db import TANGO
from val_scout.export import build, claims
from val_scout.schemas.enums import OPERATOR_FEATURES
from val_scout.services import players, rows
from val_scout.services.operator import holds as operator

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
    for new, old in (("g5", "g1"), ("g6", "g2")):
        for name, found in base.items():
            if name in {"series_team", "vetoes"}:
                continue
            out[name] += [
                deepcopy(r)
                | {"game_id": new}
                | ({"series_id": "s4"} if "series_id" in r else {})
                | ({"map": "bind"} if "map" in r else {})
                for r in found
                if r.get("game_id") == old
            ]
    for name, found in cid.items():
        out[name] += [r | {"game_id": "g5"} for r in found]
    out["series_team"] += [
        r | {"series_id": "s4"} for r in base["series_team"] if r["series_id"] == "s1"
    ]
    out["vetoes"] += [r | {"series_id": "s4"} for r in base["vetoes"] if r["series_id"] == "s2"]
    out["kills"] = [k for k in out["kills"] if (k["game_id"], k["round"]) != ("g6", 2)]
    return out


@pytest.fixture(scope="module")
def conn_of(tmp_path_factory: pytest.TempPathFactory):  # noqa: ANN201
    engine = build_db.write(tmp_path_factory.mktemp("slices") / "build.duckdb", league())
    with engine.connect() as conn:
        yield conn
    engine.dispose()


@pytest.fixture(scope="module")
def found(conn_of):  # noqa: ANN001, ANN201
    return build._windows_of_teams(conn_of, build._groups(conn_of))  # noqa: SLF001


def stored(found: list[dict[str, Any]], feature: str, window: str, m: str) -> dict[str, Any]:
    (row,) = (
        r
        for r in found
        if (r["team"], r["feature"], r["window"], r.get("map", "")) == ("tango", feature, window, m)
    )
    return json.loads(str(row["payload"]))


def test_a_map_slice_counts_only_that_map(conn_of) -> None:  # noqa: ANN001
    whole = players.build(conn_of, TANGO, "all")
    lotus = players.build(conn_of, TANGO, "all", "lotus")
    bind = players.build(conn_of, TANGO, "all", "bind")
    assert whole is not None
    assert lotus is not None
    assert bind is not None
    pool = {p.name: (p.maps.x, p.maps.n) for p in whole.players}
    on = {
        m: {p.name: (p.maps.x, p.maps.n) for p in out.players}
        for m, out in (("l", lotus), ("b", bind))
    }
    assert pool["Ace"] == (5, 5)
    assert (on["l"]["Ace"], on["b"]["Ace"]) == ((3, 3), (2, 2))
    assert "Cid" in on["l"]
    assert on["b"]["Cid"] == (1, 2)
    assert players.build(conn_of, TANGO, "all", "ascent") is None


def test_an_operator_slice_counts_only_that_map(conn_of) -> None:  # noqa: ANN001
    lotus = operator.build(conn_of, TANGO, "all", "lotus")
    bind = operator.build(conn_of, TANGO, "all", "bind")
    assert lotus is not None
    assert bind is not None
    assert (lotus.hold.attacker.n, bind.hold.attacker.n) == (6, 4)
    assert [m.map for m in lotus.by_map] == ["lotus"]
    assert (bind.changes_hands.x, bind.changes_hands.n) == (2, 2)


def test_the_slices_are_stored_per_window_and_map(found: list[dict[str, Any]]) -> None:
    keys = {
        (r["feature"], r["window"], r.get("map", ""))
        for r in found
        if r["team"] == "tango" and r["feature"] in {"players", *OPERATOR_FEATURES}
    }
    for feature in ("players", "operator"):
        for window in ("all", "2025", "cup-2025"):
            assert {(feature, window, m) for m in ("", "lotus", "bind")} <= keys


# the slices add up: the all-maps duels are the maps' duels, nothing is hidden
def test_the_slices_add_up_to_the_all_maps_answer(found: list[dict[str, Any]]) -> None:
    duels = {m: stored(found, "operator", "all", m)["opening_duels"] for m in ("", "lotus", "bind")}
    assert duels[""]["n"] == 4
    assert (duels["lotus"]["n"], duels["bind"]["n"]) == (3, 1)


def test_the_claim_recount_matches_the_export(
    conn_of,  # noqa: ANN001
    found: list[dict[str, Any]],
) -> None:
    recounted = claims.settled(conn_of, rows.team_ids(conn_of))
    wanted = {
        (r["team"], r["window"], r["feature"], r.get("map", "")): json.loads(str(r["payload"]))
        for r in found
        if r["payload"] and r["feature"] in {"veto", "operator", "overview", "habits"}
    }
    assert recounted == wanted
