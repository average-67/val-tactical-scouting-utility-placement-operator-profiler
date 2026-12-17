import json
import shutil
from typing import TYPE_CHECKING

import duckdb
import pytest

from support.client import client_of
from support.urls import FEATURE_URLS, URLS
from val_scout.core.evidence import Rate
from val_scout.core.settings import BACKEND
from val_scout.dao.app_schema import pack
from val_scout.schemas.enums import Feature, Unit
from val_scout.schemas.matchup import MatchupOut
from val_scout.schemas.overview import OverviewOut
from val_scout.schemas.veto import VetoMap, VetoOut
from val_scout.services import sheet as sheet_service

if TYPE_CHECKING:
    from pathlib import Path

    from fastapi.testclient import TestClient

T = "/api/teams/alpha"
QUIET = {"first": None, "last": None, "thin": False}
FILTERS = {"values": [], "windows": [], "seasons": [], "events": [], "patches": []}


@pytest.fixture(scope="module")
def local(app_db: Path) -> TestClient:
    return client_of(app_db)


def test_each_feature_answers_in_every_window(local: TestClient) -> None:
    for feature in ("players", "overview", "habits"):
        for window in ("all", "2025", "cup"):
            assert local.get(f"{T}/{feature}", params={"window": window}).status_code == 200


def test_the_answers_count_every_map(local: TestClient) -> None:
    overview = local.get(f"{T}/overview").json()
    assert (overview["maps_played"], [m["map"] for m in overview["maps"]]) == (
        3,
        ["lotus", "ascent"],
    )
    players = local.get(f"{T}/players").json()["players"]
    assert [(p["name"], p["played"]["x"], p["played"]["n"]) for p in players] == [("one", 3, 3)]
    habits = local.get(f"{T}/habits", params={"map": "lotus"}).json()["habits"]
    assert "comp" in {h["key"] for h in habits}
    assert "comp" not in {h["key"] for h in local.get(f"{T}/habits").json()["habits"]}


def test_players_and_operator_answer_on_a_map(local: TestClient) -> None:
    for feature in ("players", "operator"):
        assert local.get(f"{T}/{feature}", params={"map": "lotus"}).status_code == 200
        assert local.get(f"{T}/{feature}", params={"map": "ascent"}).status_code == 200
    lotus = local.get(f"{T}/operator", params={"map": "lotus"}).json()
    assert [m["map"] for m in lotus["by_map"]] == ["lotus"]


def test_the_weapon_picks_its_own_answer(local: TestClient) -> None:
    default = local.get(f"{T}/operator").json()
    assert local.get(f"{T}/operator", params={"weapon": "operator"}).json() == default
    for weapon in ("outlaw", "marshal", "odin", "judge"):
        got = local.get(f"{T}/operator", params={"weapon": weapon})
        assert got.status_code == 200
        assert got.json()["hold"]["attacker"]["unit"] == "rounds"
        timing = local.get(f"{T}/maps/operator", params={"weapon": weapon, "map": "lotus"})
        assert timing.status_code == 200
        assert timing.json()["layer"]["rows"] == [] or weapon == "outlaw"
    assert local.get(f"{T}/operator", params={"weapon": "vandal"}).status_code == 422


def test_nothing_stored_is_404_no_games_in_window(local: TestClient) -> None:
    assert "alpha" in {team["slug"] for team in local.get("/api/teams").json()}
    # alpha has an overview but no veto in the fixture: the data never recorded one
    r = local.get(f"{T}/veto")
    assert r.status_code == 404
    assert r.json() == {
        "code": "not_recorded",
        "params": {"team": "alpha", "window": "2025", "feature": "veto"},
    }
    assert local.get(f"{T}/overview?window=nope").json()["code"] == "window_not_found"
    unknown = local.get(f"{T}/habits?map=atlantis")
    assert (unknown.status_code, unknown.json()["code"]) == (404, "map_not_found")


# a veto the data never recorded is `not_recorded`, a team without games there is none
def test_an_unrecorded_veto_is_404_not_recorded(app_db: Path, tmp_path: Path) -> None:
    copy = tmp_path / "app.duckdb"
    shutil.copy(app_db, copy)
    unrecorded = client_of(copy).get(f"{T}/veto", params={"window": "cup"})
    assert (unrecorded.status_code, unrecorded.json()["code"]) == (404, "not_recorded")
    bare = tmp_path / "bare.duckdb"
    shutil.copy(app_db, bare)
    con = duckdb.connect(str(bare))
    con.execute(
        "DELETE FROM answers WHERE feature = 'overview' AND team = 'alpha' AND \"window\" = 'cup'"
    )
    con.close()
    none = client_of(bare).get(f"{T}/veto", params={"window": "cup"})
    assert (none.status_code, none.json()["code"]) == (404, "no_games_in_window")


# both teams' sides and habits come from their own stored answers; the pair stores only counters
def test_matchup_is_composed_per_pair_and_window(local: TestClient) -> None:
    for window in (None, "all", "cup"):
        params = {"opponent": "beta"} | ({"window": window} if window else {})
        out = local.get(f"{T}/matchup", params=params).json()
        other = local.get("/api/teams/beta/matchup", params=params | {"opponent": "alpha"}).json()
        assert (out["team"], out["opponent"]) == (other["opponent"], other["team"]), window
        assert [(h["team"], h["opponent"]) for h in out["habits"]] == [
            (h["opponent"], h["team"]) for h in other["habits"]
        ]
    overview = local.get(f"{T}/overview").json()
    assert (
        out["team"]["maps"] == local.get(f"{T}/overview", params={"window": "cup"}).json()["maps"]
    )
    assert overview["maps"]  # the default window has maps too


def test_matchup_without_stored_pair_still_compares_both_teams(
    app_db: Path, tmp_path: Path
) -> None:
    copy = tmp_path / "app.duckdb"
    shutil.copy(app_db, copy)
    con = duckdb.connect(str(copy))
    con.execute("DELETE FROM answers WHERE feature = 'matchup' AND team = 'alpha'")
    con.close()
    r = client_of(copy).get(f"{T}/matchup", params={"opponent": "beta", "window": "all"})
    assert r.status_code == 200
    assert r.json()["team"]["maps"]
    assert r.json()["opponent"]["maps"]
    assert r.json()["habits"]


def test_coverage_query_labels_stored_rows_not_available_matchups(
    app_db: Path, tmp_path: Path
) -> None:
    copy = tmp_path / "app.duckdb"
    shutil.copy(app_db, copy)
    con = duckdb.connect(str(copy))
    con.execute("DELETE FROM answers WHERE feature = 'matchup'")
    result = con.execute((BACKEND / "sql" / "feature_coverage.sql").read_text())
    columns = [column[0] for column in result.description]
    rows = result.fetchall()
    con.close()
    assert columns == ["feature", "teams_with_stored_rows", "teams_listed"]
    assert ("overview", 2, 2) in rows
    assert all(row[0] != "matchup" for row in rows)
    response = client_of(copy).get(f"{T}/matchup", params={"opponent": "beta", "window": "all"})
    assert response.status_code == 200
    assert response.json()["team"]["maps"]
    assert response.json()["opponent"]["maps"]


@pytest.mark.parametrize("missing_team", ["alpha", "beta"])
@pytest.mark.parametrize("feature", ["overview", "habits"])
def test_matchup_without_a_required_answer_is_404(
    app_db: Path, tmp_path: Path, missing_team: str, feature: str
) -> None:
    copy = tmp_path / "app.duckdb"
    shutil.copy(app_db, copy)
    con = duckdb.connect(str(copy))
    con.execute(
        "DELETE FROM answers WHERE feature = ? AND team = ? AND \"window\" = 'all' AND map = ''",
        [feature, missing_team],
    )
    con.close()
    client = client_of(copy)
    assert {"alpha", "beta"} <= {team["slug"] for team in client.get("/api/teams").json()}
    r = client.get(f"{T}/matchup", params={"opponent": "beta", "window": "all"})
    assert r.status_code == 404
    assert r.json() == {"code": "no_games_in_window", "params": {"team": "alpha", "window": "all"}}


# the sheet is the stored overview, veto, Operator, habits, spots and matchup answers put together
def test_sheet_uses_only_answers(local: TestClient) -> None:
    params = {"opponent": "beta", "window": "cup"}
    sheet = local.get(f"{T}/sheet", params=params).json()

    def read(feature: Feature, map_name: str | None) -> object:
        path = {Feature.maps_utility: "maps/utility"}.get(feature, feature.value)
        query = {"window": "cup"} | ({"map": map_name} if map_name else {})
        r = local.get(f"{T}/{path}", params=query)
        return r.json() if r.status_code == 200 else None

    composed = sheet_service.from_answers(
        read,
        OverviewOut.model_validate(local.get(f"{T}/overview", params={"window": "cup"}).json()),
        MatchupOut.model_validate(local.get(f"{T}/matchup", params=params).json()).counters,
    )
    scope = local.get(f"{T}/overview", params={"window": "cup"}).json()["scope"]
    assert sheet == composed.model_dump(mode="json") | {"scope": scope | {"opponent": "beta"}}
    assert [m["map"] for m in sheet["maps"]] == ["lotus", "ascent"]


@pytest.mark.parametrize(
    ("params", "code"), [({}, "invalid_request"), ({"opponent": "alpha"}, "same_team")]
)
def test_matchup_needs_another_team(local: TestClient, params: dict, code: str) -> None:
    # the sheet answers without an opponent, so only a wrong one is refused there
    for path in ("matchup", "sheet") if params else ("matchup",):
        r = local.get(f"{T}/{path}", params=params)
        assert (r.status_code, r.json()["code"]) == (422, code)


def test_reference_has_habit_codes(local: TestClient) -> None:
    out = local.get("/api/reference").json()
    notes = [n["key"] for n in out["tests"]]
    assert notes[:2] == ["habit.pace.attacker", "habit.pace.defender"]
    assert notes[2:8] == [f"habit.{k}" for k in ("trade", "operator_gun_buys")] + [
        "habit.post_plant.attacker",
        "habit.spacing.attacker",
        "habit.pistol",
        "habit.comp",
    ]
    evidence = {n["key"]: n["evidence"] for n in out["tests"]}
    habits = local.get(f"{T}/habits", params={"map": "lotus"}).json()["habits"]
    # a test that could not run (too few teams in the fixture) is `untested` in the reference
    assert all(evidence[h["test"]] in (h["evidence"], "untested") for h in habits)
    held = out["buy_league"]["held"]
    assert (held["x"], held["n"]) == (out["buy_league"]["won_with"]["n"], 6)
    # each held-out test: team and league x/n (same units but for the spots), the evidence
    rows = {r["kind"]: r for r in out["evaluation"]}
    assert "comp" in rows
    for r in rows.values():
        assert r["hit"]["unit"] == r["league"]["unit"]
        if not r["kind"].startswith("spots_"):
            assert r["hit"]["n"] == r["league"]["n"]
        gain = r["gain_low"] is not None and r["gain_low"] > 0
        assert r["evidence"] == ("repeats" if gain else "history")
    comp = next(n for n in out["tests"] if n["key"] == "habit.comp")
    assert (comp["hit"], comp["league"]) == (rows["comp"]["hit"], rows["comp"]["league"])


def _tests_named(value: object) -> set[str]:
    if isinstance(value, dict):
        found = (
            {value["test"]} if isinstance(value.get("test"), str) and "evidence" in value else set()
        )
        return found.union(*(_tests_named(v) for v in value.values()))
    if isinstance(value, list):
        return set().union(*(_tests_named(v) for v in value))
    return set()


# every `test` an answer names is a key of /api/reference `tests` or `evaluation`
def test_every_test_key_resolves_in_the_reference(local: TestClient) -> None:
    ref = local.get("/api/reference").json()
    known = {n["key"] for n in ref["tests"]} | {r["key"] for r in ref["evaluation"]}
    used: set[str] = set()
    for url in URLS + FEATURE_URLS:
        used |= _tests_named(local.get(url).json())
    assert used
    assert used <= known, used - known


# the plan is composed from the two stored veto answers; none stored has no steps, never a 404
def test_veto_plan_without_stored_vetoes_has_no_steps(local: TestClient) -> None:
    r = local.get(f"{T}/veto/plan", params={"opponent": "beta", "window": "cup"})
    assert r.status_code == 200
    assert r.json() == {
        "team_window": "cup",
        "opponent_window": "cup",
        "gone": [],
        "order": [],
    }
    assert local.get(f"{T}/veto/plan").status_code == 422


# no window: each team is read in its own meta window, so two teams with different meta keys both
# get steps; an explicit window reads both in that one
def test_veto_plan_reads_each_team_in_its_own_meta_window(app_db: Path, tmp_path: Path) -> None:
    copy = tmp_path / "app.duckdb"
    shutil.copy(app_db, copy)

    def veto(start: str) -> str:
        r = Rate(x=2, n=3, unit=Unit.series)
        m = VetoMap(map=start, bans=r, picks=r, first_bans=r, decider=r)
        return VetoOut(maps=[m], after=[], usual=[], thin=True).model_dump_json()

    con = duckdb.connect(str(copy))
    for team, window, first in (
        ("alpha", "patches-1.00-1.00", "bind"),
        ("beta", "patches-2.00-2.00", "haven"),
    ):
        con.execute("INSERT INTO catalog_windows VALUES (?, ?, 4)", [team, window])
        # the export names the meta window in the team's filters answer
        meta = {"value": window, "played": 4, "kind": "meta", **QUIET}
        con.execute(
            "UPDATE answers SET payload = ? WHERE feature = 'filters' AND team = ? AND map = ''",
            [pack(json.dumps(FILTERS | {"windows": [meta], "meta": meta})), team],
        )
        con.execute(
            "INSERT INTO answers VALUES ('veto', ?, ?, '', '', ?)",
            [team, window, pack(veto(first))],
        )
    con.close()
    out = client_of(copy).get(f"{T}/veto/plan", params={"opponent": "beta"}).json()
    assert (out["team_window"], out["opponent_window"]) == (
        "patches-1.00-1.00",
        "patches-2.00-2.00",
    )
    assert [(s["who"], s["map"]) for s in out["order"][:2]] == [
        ("team", "bind"),
        ("opponent", "haven"),
    ]
    same = (
        client_of(copy).get(f"{T}/veto/plan", params={"opponent": "beta", "window": "cup"}).json()
    )
    assert (same["team_window"], same["opponent_window"]) == ("cup", "cup")


def test_veto_plan_marks_repeats_only_for_the_meta_patch_range(
    app_db: Path, tmp_path: Path
) -> None:
    copy = tmp_path / "app.duckdb"
    shutil.copy(app_db, copy)
    meta, other = "patches-11.00-11.00", "patches-12.00-12.00"
    r = Rate(x=3, n=6, unit=Unit.series)

    def veto(start: str) -> str:
        m = VetoMap(map=start, bans=r, picks=r, first_bans=r, decider=r)
        return VetoOut(maps=[m], after=[], usual=[], thin=True).model_dump_json()

    con = duckdb.connect(str(copy))
    for team, first in (("alpha", "bind"), ("beta", "haven")):
        for window in (meta, other):
            con.execute("INSERT INTO catalog_windows VALUES (?, ?, 6)", [team, window])
            con.execute(
                "INSERT INTO answers VALUES ('veto', ?, ?, '', '', ?)",
                [team, window, pack(veto(first))],
            )
        meta_entry = {"value": meta, "played": 6, "kind": "meta", **QUIET}
        other_entry = {"value": other, "played": 6, "kind": "range", **QUIET}
        payload = FILTERS | {"windows": [meta_entry, other_entry], "meta": meta_entry}
        con.execute(
            "UPDATE answers SET payload = ? WHERE feature = 'filters' AND team = ? AND map = ''",
            [pack(json.dumps(payload)), team],
        )
    con.close()

    client = client_of(copy)
    meta_plan = client.get(f"{T}/veto/plan", params={"opponent": "beta", "window": meta}).json()
    other_plan = client.get(f"{T}/veto/plan", params={"opponent": "beta", "window": other}).json()

    assert meta_plan["order"][0]["evidence"] == "repeats"
    assert [(s["evidence"], s["test"]) for s in other_plan["order"][:2]] == [
        ("history", None),
        ("history", None),
    ]


# the plan names only maps of the active pool, and a first ban seen in one series
def test_veto_plan_stays_in_the_active_pool(app_db: Path, tmp_path: Path) -> None:
    copy = tmp_path / "app.duckdb"
    shutil.copy(app_db, copy)

    def veto(team_maps: dict[str, int]) -> str:
        n = 3
        maps = [
            VetoMap(
                map=m,
                bans=Rate(x=f, n=n, unit=Unit.series),
                picks=Rate(x=0, n=n, unit=Unit.series),
                first_bans=Rate(x=f, n=n, unit=Unit.series),
                decider=Rate(x=0, n=n, unit=Unit.series),
            )
            for m, f in team_maps.items()
        ]
        return VetoOut(
            maps=maps, after=[], usual=[], thin=True, pool=["haven", "lotus"]
        ).model_dump_json()

    con = duckdb.connect(str(copy))
    for team, found in (("alpha", {"bind": 2, "haven": 1}), ("beta", {"lotus": 1})):
        con.execute(
            "INSERT INTO answers VALUES ('veto', ?, 'cup', '', '', ?)", [team, pack(veto(found))]
        )
    con.close()
    out = client_of(copy).get(f"{T}/veto/plan", params={"opponent": "beta", "window": "cup"}).json()
    assert [(s["who"], s["map"]) for s in out["order"][:2]] == [
        ("team", "haven"),
        ("opponent", "lotus"),
    ]
    assert (out["order"][0]["rate"]["x"], out["order"][0]["rate"]["n"]) == (1, 3)
    # lotus already out: the opponent has no other map, the team's first ban stays
    got = client_of(copy).get(
        f"{T}/veto/plan", params={"opponent": "beta", "window": "cup", "gone": ["lotus"]}
    )
    assert got.json()["gone"] == ["lotus"]
    assert [(s["who"], s["map"]) for s in got.json()["order"][:2]] == [
        ("team", "haven"),
        ("opponent", None),
    ]
    refused = client_of(copy).get(
        f"{T}/veto/plan", params={"opponent": "beta", "window": "cup", "gone": ["atlantis"]}
    )
    assert (refused.status_code, refused.json()["code"]) == (404, "map_not_found")


def test_veto_plan_unknown_team_repeated_as_opponent_is_404(local: TestClient) -> None:
    r = local.get("/api/teams/nobody/veto/plan", params={"opponent": "nobody"})
    assert (r.status_code, r.json()["code"]) == (404, "team_not_found")


def test_counters_are_composed_from_the_stored_answers(local: TestClient) -> None:
    got = local.get("/api/teams/alpha/counters", params={"window": "all"})
    assert got.status_code == 200
    body = got.json()
    assert body["scope"]["window"] == "all"
    assert isinstance(body["flags"], list)
    for s in body["flags"]:
        assert not s["rate"]["hidden"]
        assert isinstance(s["subject"], str)
        assert {"subject", "threshold", "rate", "league", "map", "side", "why"} <= s.keys()
    assert local.get("/api/teams/zzz/counters").status_code == 404
    refused = local.get("/api/teams/alpha/counters", params={"window": "nope"})
    assert refused.json()["code"] == "window_not_found"


# /counters owns the spot counters: /matchup and the sheet carry its rows unchanged
def test_counters_own_the_spot_counters_the_matchup_carries(local: TestClient) -> None:
    params = {"window": "cup", "opponent": "beta"}
    paired = local.get(f"{T}/counters", params=params).json()
    assert paired["counters"] == local.get(f"{T}/matchup", params=params).json()["counters"]
    assert paired["scope"]["opponent"] == "beta"
    alone = local.get(f"{T}/counters", params={"window": "cup"}).json()
    assert [(c["map"], c["spot_cell"], c["ability"]) for c in alone["counters"]] == [
        (c["map"], c["spot_cell"], c["ability"]) for c in paired["counters"]
    ]
    assert all(c["clear_with"] == [] for c in alone["counters"])
    sheet = local.get(f"{T}/sheet", params=params).json()
    assert [c for m in sheet["maps"] for c in m["counters"]] == paired["counters"]
    assert local.get(f"{T}/counters", params={"opponent": "alpha"}).status_code == 422


def test_the_win_chance_is_one_map_against_the_opponent(local: TestClient) -> None:
    got = local.get(f"{T}/win-chance", params={"opponent": "beta"})
    assert got.status_code == 200
    body = got.json()
    assert ([r["n"] for r in body["records"].values()], body["ready"]) == ([3, 3], False)
    assert 0 < body["chance"] < 1
    assert body["evidence"] in {"estimated", "history", "untested"}
    assert body["test"] == "win_estimate_under_ready"
    assert local.get(f"{T}/matchup", params={"opponent": "beta"}).json()["win"] == body
    swapped = local.get("/api/teams/beta/win-chance", params={"opponent": "alpha"}).json()
    assert swapped["chance"] == pytest.approx(1 - body["chance"], abs=0.002)


def test_the_win_chance_refuses_unknown_and_same_teams(local: TestClient) -> None:
    assert local.get(f"{T}/win-chance", params={"opponent": "nope"}).status_code == 404
    assert local.get(f"{T}/win-chance", params={"opponent": "alpha"}).status_code == 422
    assert local.get(f"{T}/win-chance").status_code == 422


def test_the_players_carry_their_traits_over_every_map_only(local: TestClient) -> None:
    player = local.get(f"{T}/players").json()["players"][0]
    survived = next(t for t in player["traits"] if t["trait"] == "survived_per_round")
    assert survived["played"]["unit"] == "rounds"
    assert survived["value"] == round(survived["played"]["x"] / survived["played"]["n"], 3)
    assert survived["evidence"] in {"repeats", "history", "untested"}
    on_map = local.get(f"{T}/players", params={"map": "lotus"}).json()["players"][0]
    assert on_map["traits"] == []


def test_the_flags_are_the_counter_flags(
    local: TestClient,
) -> None:
    flags = local.get(f"{T}/flags").json()
    assert flags["flags"] == local.get(f"{T}/counters").json()["flags"]
    assert "counters" not in flags
