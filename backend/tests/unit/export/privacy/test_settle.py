from typing import Any

import pytest

from support.holders import block
from support.relations import (
    KINDS,
    MEMBERS,
    TREE,
    overview,
    rate,
    slice_players,
    veto_body,
    vmap,
)
from val_scout.core.evidence import Evidence, Rate
from val_scout.export.privacy.relations import (
    Relation,
    across_maps,
    across_slices,
    across_windows,
    inside,
    one_game_left,
    window_relations,
    window_tree,
)
from val_scout.export.privacy.settle import (
    no_single_games,
    publish,
    publish_habits,
    settle,
    settle_cells,
)
from val_scout.schemas.enums import Feature, HabitKey, Side, Strength, Unit
from val_scout.schemas.habits import Habit, HabitsOut
from val_scout.schemas.operator import AgentHold, BySide, OperatorOut
from val_scout.schemas.overview import MapRecord, OverviewOut
from val_scout.schemas.veto import VetoOut


def operator_answer(agent_x: tuple[int, int]) -> OperatorOut:
    rounds = Unit.rounds
    return OperatorOut(
        hold=BySide(
            attacker=Rate(x=3, n=3, unit=rounds),
            defender=Rate(x=3, n=3, unit=rounds),
        ),
        by_buy={},
        main_holder=None,
        changes_hands=Rate(x=0, n=0, unit=Unit.maps),
        pickups=Rate(x=0, n=0, unit=rounds),
        pickups_precise=Rate(x=0, n=0, unit=rounds),
        won_with=Rate(x=0, n=6, unit=rounds),
        won_without=Rate(x=0, n=0, unit=rounds),
        opening_duels=Rate(x=0, n=0, unit=rounds),
        league_opening_duels=Rate(x=0, n=0, unit=rounds),
        by_map=[],
        by_agent=[
            AgentHold(agent=agent, **block(x, 6))
            for agent, x in zip(("jett", "omen"), agent_x, strict=True)
        ],
    )


@pytest.mark.parametrize(
    ("agent_x", "hidden_agent"),
    [((3, 2), "omen"), ((4, 2), None), ((3, 1), None)],
)
def test_published_operator_hides_an_agent_only_for_a_one_round_remainder(
    agent_x: tuple[int, int], hidden_agent: str | None
) -> None:
    result = publish(operator_answer(agent_x))
    assert isinstance(result, dict)
    parts = {part["agent"]: part["held"] for part in result["by_agent"]}

    if hidden_agent is None:
        assert all(not part["hidden"] for part in parts.values())
        assert [(parts[a]["x"], parts[a]["n"]) for a in ("jett", "omen")] == [
            (x, 6) for x in agent_x
        ]
    else:
        assert (
            parts[hidden_agent]["x"],
            parts[hidden_agent]["n"],
            parts[hidden_agent]["hidden"],
        ) == (
            0,
            0,
            True,
        )


def habits(seen: int) -> HabitsOut:
    rate_ = Rate(x=1, n=seen, unit=Unit.maps)
    habit = Habit(
        key=HabitKey.pace,
        side=Side.attacker,
        rate=rate_,
        league=rate_,
        shrunk=0.5,
        strength=Strength.strong,
        seen=rate_,
        evidence=Evidence.repeats,
        comp=None,
    )
    return HabitsOut(habits=[habit])


def test_a_hidden_one_map_part_leaves_one_map_by_subtraction_so_the_writer_hides_another() -> None:
    found = publish_habits({"": habits(4), "a": habits(3), "b": habits(1)})
    seen = {m: b["habits"][0]["seen"] for m, b in found.items()}
    assert seen["b"]["hidden"]
    assert seen["a"]["hidden"]  # the smallest part still shown goes too
    assert seen[""]["n"] == 4
    assert [one_game_left(r) for r in across_maps(found[""], [found["a"], found["b"]])] == [
        False,
        False,
        False,
    ]


# a shrunk rate is computed from the counts, so a hidden rate takes it along
def test_a_habit_with_a_hidden_rate_keeps_no_shrunk_rate() -> None:
    found = publish_habits({"": habits(4), "a": habits(3), "b": habits(1)})
    assert found["b"]["habits"][0]["rate"]["hidden"]
    assert found["b"]["habits"][0]["shrunk"] is None
    assert found[""]["habits"][0]["shrunk"] == 0.5


def test_a_rounds_rate_hidden_by_the_remainder_rule_keeps_its_unit() -> None:
    model = OverviewOut(
        evidence=Evidence.history,
        record=None,
        economy=[],
        maps=[
            MapRecord(
                map="m1",
                maps=Rate(x=1, n=2, unit=Unit.maps),
                rounds=Rate(x=2, n=4, unit=Unit.rounds),
            )
        ],
        rounds=5,
        maps_played=2,
        sides=[],
    )
    result = publish(model)
    assert isinstance(result, dict)
    assert result["maps"][0]["rounds"] == {
        "x": 0,
        "n": 0,
        "unit": "rounds",
        "hidden": True,
        "low": None,
        "high": None,
        "thin": True,
    }


def test_every_rate_over_one_is_hidden_whatever_its_unit() -> None:
    out = no_single_games({"a": [rate(1, unit="casts")], "b": rate(2)})
    assert isinstance(out, dict)
    assert out["a"][0]["hidden"]
    assert (out["a"][0]["x"], out["a"][0]["n"], out["a"][0]["unit"]) == (0, 0, "casts")
    assert out["b"] == rate(2)


def test_veto_deciders_leave_no_one_series_by_subtraction() -> None:
    # 5 series, deciders 2 + 2: the fifth is left alone, so a published part must go
    body = veto_body(vmap("a", first=3, decider=2), vmap("b", first=2, decider=2))
    assert {r.name: one_game_left(r) for r in inside("veto", body)} == {
        "first_bans": False,
        "picks": False,
        "decider": True,
    }
    done = _settle_veto_body(body)
    assert all(not one_game_left(r) for r in inside("veto", done))
    assert sum(m["decider"]["hidden"] for m in done["maps"]) == 1
    assert [m["decider"]["x"] for m in done["maps"]] == [0, 2] or [
        m["decider"]["x"] for m in done["maps"]
    ] == [2, 0]


def test_veto_picks_leave_no_one_series_by_subtraction() -> None:
    # 5 series, picks 2 + 2 (one series ended with no recorded pick)
    maps = [vmap("a", first=0, decider=0), vmap("b", first=0, decider=0)]
    for m in maps:
        m["picks"] = rate(5, x=2, unit="series")
    body = veto_body(*maps)
    assert {r.name: one_game_left(r) for r in inside("veto", body)}["picks"]
    done = _settle_veto_body(body)
    assert sum(m["picks"]["hidden"] for m in done["maps"]) == 1


def test_veto_with_no_remainder_is_left_alone() -> None:
    body = veto_body(vmap("a", first=3, decider=3), vmap("b", first=2, decider=2))
    assert not any(
        m[f]["hidden"] for m in _settle_veto_body(body)["maps"] for f in ("first_bans", "decider")
    )


def _settle_veto_body(body: dict[str, Any]) -> dict[str, Any]:
    out = VetoOut.model_validate(body)
    published_body = publish(out)
    assert isinstance(published_body, dict)
    return published_body


def players(*found: tuple[str, int, int]) -> dict[str, Any]:
    return {
        "players": [
            {
                "name": name,
                "maps": rate(n, x=x),
                "agents": [{"agent": "jett", "maps": rate(x, x=x)}],
            }
            for name, x, n in found
        ]
    }


def test_a_season_against_its_events_cell_by_cell_leaves_one_map_when_an_event_drops_the_cell() -> (
    None
):
    bodies = {
        "2025": players(("cid", 3, 5)),
        "a": players(("cid", 2, 3)),
        "b": {"players": []},  # Cid's one map in event b is under the floor
    }
    found = across_windows("players", TREE, bodies)
    assert [r.name.split("/")[-1] for r in found if one_game_left(r)] == ["x", "n", "x"]
    settle(found)
    assert bodies["a"]["players"][0]["maps"]["hidden"]  # the smallest part still shown goes
    assert not any(one_game_left(r) for r in found)


def test_a_meta_window_against_the_window_around_it_leaves_one_win_when_x_differs_by_one() -> None:
    def overview(wins: int, played: int) -> dict[str, Any]:
        return {
            "maps_played": played,
            "rounds": 0,
            "maps": [{"map": "m", "maps": rate(played, x=wins)}],
        }

    bodies = {"all": overview(3, 4), "meta": overview(2, 2)}
    found = across_windows("overview", [("all", ["meta"])], bodies)
    assert [r.field for r in found if one_game_left(r)] == ["x"]
    settle(found)
    assert bodies["meta"]["maps"][0]["maps"]["hidden"]
    assert not any(one_game_left(r) for r in found)


def test_a_part_that_adds_nothing_to_the_count_left_is_not_hidden_first() -> None:
    def cell(x: int, n: int) -> dict[str, Any]:
        return {"x": x, "n": n, "unit": "maps", "hidden": False}

    parts = [cell(0, 2), cell(2, 6)]
    settle([Relation("x", 3, parts, "x")])
    assert [p["hidden"] for p in parts] == [False, True]


# 5 series in all (A = 3, B = 2), 4 in the season (A = 2, B = 2): one series is outside the
# season, and map A's first ban, pick and decider count differs by exactly one
def test_a_veto_in_all_against_its_season_leaves_one_series_outside() -> None:
    def veto(n: int, a: int, b: int) -> dict[str, Any]:
        def cell(x: int) -> dict[str, Any]:
            return rate(n, x=x, unit="series")

        maps = [
            {"map": m, "bans": cell(0), "picks": cell(x), "first_bans": cell(x), "decider": cell(x)}
            for m, x in (("a", a), ("b", b))
        ]
        return {"maps": maps, "after": [], "usual": [], "thin": True}

    bodies = {"all": veto(5, 3, 2), "2025": veto(4, 2, 2)}
    found = across_windows("veto", [("all", ["2025"])], bodies)
    flagged = {r.name for r in found if one_game_left(r)}
    for part in ("first_bans", "picks", "decider"):
        assert any(part in name and name.endswith("/x") and "'a'" in name for name in flagged)
    settle(found)
    assert not any(one_game_left(r) for r in found)
    assert bodies["2025"]["maps"][0]["picks"]["hidden"]


# hiding a cell across windows can leave one series inside the answer, so both are settled together
def test_hiding_across_windows_leaves_no_one_series_inside_the_answer() -> None:
    def veto(n: int, a: int, b: int) -> dict[str, Any]:
        def cell(x: int) -> dict[str, Any]:
            return rate(n, x=x, unit="series")

        maps = [
            {"map": m, "bans": cell(0), "picks": cell(x), "first_bans": cell(0), "decider": cell(0)}
            for m, x in (("a", a), ("b", b))
        ]
        return {"maps": maps, "after": [], "usual": [], "thin": True}

    bodies = {"all": veto(5, 2, 3), "2025": veto(3, 1, 2)}
    settle(window_relations("veto", [("all", ["2025"])], bodies))
    for body in bodies.values():
        assert not any(one_game_left(r) for r in inside("veto", body))
    assert not any(one_game_left(r) for r in across_windows("veto", [("all", ["2025"])], bodies))


def test_the_writer_hides_the_smallest_slice_still_shown() -> None:
    bodies = {"": slice_players(5, 5), "lotus": slice_players(4, 4)}
    settle(across_slices("players", bodies))
    assert bodies["lotus"]["players"][0]["maps"]["hidden"]
    assert bodies[""]["players"][0]["maps"]["n"] == 5
    assert not any(one_game_left(r) for r in across_slices("players", bodies))


# hiding a map's cell for the windows' sake must hold for the maps of the window too
def test_cells_settle_over_windows_and_maps_together() -> None:
    tree = [("all", ["cup"])]
    bodies = {
        ("all", ""): slice_players(6, 6),
        ("all", "lotus"): slice_players(4, 4),
        ("all", "bind"): slice_players(2, 2),
        ("cup", ""): slice_players(5, 5),
        ("cup", "lotus"): slice_players(4, 4),
        ("cup", "bind"): slice_players(1, 1),
    }
    assert settle_cells("players", tree, bodies) is True
    assert settle_cells("players", tree, bodies) is False  # settled: nothing left to hide
    for window in ("all", "cup"):
        by_map = {m: b for (w, m), b in bodies.items() if w == window}
        assert not any(one_game_left(r) for r in across_slices("players", by_map)), window
    for m in ("", "lotus", "bind"):
        by_window = {w: b for (w, mm), b in bodies.items() if mm == m}
        assert not any(one_game_left(r) for r in across_windows("players", tree, by_window)), m


def test_site_read_league_cells_settle_only_with_the_same_league_population() -> None:
    def body(rounds: int) -> dict[str, Any]:
        return {
            "cells": [],
            "league": [
                {
                    "by_s": 20,
                    "area": "east",
                    "rounds": rate(rounds, x=rounds, unit="rounds"),
                    "hits": [],
                }
            ],
        }

    bodies = {("2025", ""): body(10), ("last-5", ""): body(9)}
    assert settle_cells(
        Feature.site_read,
        [("2025", ["last-5"])],
        bodies,
        {"2025": "2025", "last-5": "2025"},
    )
    assert bodies["last-5", ""]["league"][0]["rounds"]["hidden"]

    different_population = {("2025", ""): body(10), ("last-5", ""): body(9)}
    assert not settle_cells(
        Feature.site_read,
        [("2025", ["last-5"])],
        different_population,
        {"2025": "2025", "last-5": "2024"},
    )
    assert not different_population["last-5", ""]["league"][0]["rounds"]["hidden"]


# the league's figure of a window is the sum of its figures on each map
def test_the_leagues_cells_are_subtracted_across_maps_too() -> None:
    def operator(n: int) -> dict[str, Any]:
        return {"league_opening_duels": rate(n, x=n, unit="duels")}

    bodies = {"": operator(10), "lotus": operator(4), "bind": operator(5)}
    assert [r.name for r in across_slices("operator", bodies) if one_game_left(r)] != []
    settle(across_slices("operator", bodies))
    assert not any(one_game_left(r) for r in across_slices("operator", bodies))


# Hiding the defender's hold cell across windows lowers the rounds the buys are counted against:
# the by_buy parts must be settled again against the new total, or one round is left over.
def test_a_hidden_hold_side_is_settled_again_against_the_buys() -> None:
    def body(defender_x: int, half_x: int, full_x: int) -> dict[str, Any]:
        buys = {"pistol": (26, 0), "eco": (25, 0), "half": (72, half_x), "full": (113, full_x)}
        return {
            "hold": {
                "attacker": rate(124, unit="rounds"),
                "defender": rate(112, x=defender_x, unit="rounds"),
            },
            "by_buy": {b: rate(n, x=x, unit="rounds") for b, (n, x) in buys.items()},
            "by_map": [],
            "won_with": rate(0, unit="rounds"),
            "won_without": rate(0, unit="rounds"),
        }

    bodies = {("all", ""): body(7, 4, 3), ("w", ""): body(6, 4, 2)}
    settle_cells("operator_outlaw", [("all", ["w"])], bodies)
    left = [
        r.name for b in bodies.values() for r in inside("operator_outlaw", b) if one_game_left(r)
    ]
    assert left == []


@pytest.mark.parametrize(("window_n", "slice_n", "slice_hidden"), [(9, 8, True), (10, 8, False)])
def test_opponent_slice_is_hidden_only_when_one_round_is_left(
    window_n: int, slice_n: int, *, slice_hidden: bool
) -> None:
    def body(n: int) -> dict[str, Any]:
        return {
            "hold": {
                "attacker": rate(n, unit="rounds"),
                "defender": rate(0, unit="rounds"),
            },
            "by_buy": {},
            "by_map": [],
            "won_with": rate(0, unit="rounds"),
            "won_without": rate(0, unit="rounds"),
        }

    bodies = {("all", ""): body(window_n), ("all>b", ""): body(slice_n)}
    settle_cells(Feature.operator, [("all", ["all>b"])], bodies)
    assert bodies[("all>b", "")]["hold"]["attacker"]["hidden"] is slice_hidden
    assert not bodies[("all", "")]["hold"]["attacker"]["hidden"]


# two ranges that differ by one map: the longer has 5 on the cell, the shorter 4
def test_two_ranges_that_differ_by_one_map_leave_one_game_and_the_larger_cell_is_hidden() -> None:
    bodies = {"patches-1-3": overview(5, 5), "patches-1-2": overview(4, 4)}
    tree = window_tree("t", KINDS, {}, MEMBERS)
    found = across_windows("overview", tree, bodies)
    assert [r.name for r in found if one_game_left(r)]
    settle(found)
    assert not any(one_game_left(r) for r in found)
    assert bodies["patches-1-2"]["maps"][0]["maps"]["hidden"]


def test_settle_says_whether_it_hid_a_part() -> None:
    assert settle([Relation("a", 5, [rate(3), rate(1)])]) is True
    assert settle([Relation("a", 5, [rate(3), rate(2)])]) is False


def _players(n: int) -> dict:
    rate = Rate(x=n // 2, n=n, unit=Unit.casts).model_dump(mode="json")
    follow = {"ability": "recon-bolt", "rate": rate, "league": rate, "shrunk": 0.5}
    return {"players": [{"name": "Ace", "follow_ups": [follow]}]}


# the same for a follow-up: a shrunk rate over a count the remainder rule hid goes with it
def test_a_follow_up_with_a_hidden_rate_keeps_no_shrunk_rate() -> None:
    bodies = {("all", ""): _players(5), ("s", ""): _players(4)}  # 5 - 4 leaves one cast
    assert settle_cells(Feature.players, [("all", ["s"])], bodies)
    kid, whole = bodies["s", ""]["players"][0], bodies["all", ""]["players"][0]
    assert kid["follow_ups"][0]["rate"]["hidden"]
    assert kid["follow_ups"][0]["shrunk"] is None
    assert whole["follow_ups"][0]["shrunk"] == 0.5


# the rounds a holder held are `won_with` n: a hidden `held` hides the rest of the row
def test_a_holder_row_with_hidden_held_shows_no_other_count() -> None:
    result = publish(operator_answer((3, 2)))
    assert isinstance(result, dict)
    omen = next(a for a in result["by_agent"] if a["agent"] == "omen")
    assert omen["held"]["hidden"]
    rates = [omen["won_with"], omen["won_without"], omen["opening_duels"], *omen["by_buy"].values()]
    rates += [omen["hold"]["attacker"], omen["hold"]["defender"]]
    assert all(r["hidden"] and (r["x"], r["n"]) == (0, 0) for r in rates)
    jett = next(a for a in result["by_agent"] if a["agent"] == "jett")
    assert not jett["won_with"]["hidden"]


def site_body(*cells: tuple[int, str, int, int]) -> dict[str, Any]:
    def cell(end: int, area: str, x: int, n: int) -> dict[str, Any]:
        return {
            "by_s": end,
            "area": area,
            "rounds": rate(n, x=x, unit="rounds"),
            "hits": [{"site": "East site", "rate": rate(x, x=x, unit="rounds")}],
        }

    return {"cells": [cell(*c) for c in cells], "league": []}


# 20 rounds planted after 20 s, 19 in the cell shown: the other cell (under the floor) was 1 round
def test_the_cells_shown_at_an_end_leave_none_or_two_or_more_rounds() -> None:
    body = site_body((20, "East site", 19, 20))
    found = inside("site_read", body)
    assert [(r.name, r.left, one_game_left(r)) for r in found] == [("cells/20", 1, True)]
    bodies = {("all", "lotus"): body}
    assert settle_cells("site_read", [], bodies)
    cell = body["cells"][0]
    assert cell["rounds"]["hidden"]
    # a hidden cell shows no hit either: the hits would give its rounds back
    assert cell["hits"][0]["rate"]["hidden"]
    assert not any(one_game_left(r) for r in inside("site_read", body))


def test_a_cell_in_a_window_and_the_windows_under_it_differs_by_none_or_two_or_more() -> None:
    parent = site_body((20, "East site", 9, 20))
    kids = {
        "a": site_body((20, "East site", 8, 20)),  # 9 - 8 = 1 round left by the kid
        "b": site_body(),
    }
    tree = [("all", ["a", "b"])]
    bodies = {("all", "lotus"): parent, ("a", "lotus"): kids["a"], ("b", "lotus"): kids["b"]}
    assert settle_cells("site_read", tree, bodies)
    # the smallest part still shown goes: the kid's cell, whole
    assert kids["a"]["cells"][0]["rounds"]["hidden"]
    assert kids["a"]["cells"][0]["hits"][0]["rate"]["hidden"]
    assert not parent["cells"][0]["rounds"]["hidden"]
