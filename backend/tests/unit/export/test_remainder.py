from typing import Any

import pytest

from val_scout.core.evidence import Rate
from val_scout.export.check import Kept, window_remainders
from val_scout.export.remainder import (
    Relation,
    across_maps,
    across_slices,
    across_windows,
    inside,
    no_single_games,
    one_game_left,
    published,
    published_habits,
    settle,
    settle_cells,
    window_relations,
    window_tree,
)
from val_scout.schemas.enums import Feature, HabitKey, Side, Unit
from val_scout.schemas.habits import Habit, HabitsOut
from val_scout.schemas.operator import AgentHold, BySide, OperatorOut
from val_scout.schemas.overview import MapRecord, OverviewOut
from val_scout.schemas.veto import VetoOut


def rate(n: int, *, x: int = 0, unit: str = "maps") -> dict[str, Any]:
    return {"x": x, "n": n, "unit": unit, "hidden": False}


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
            AgentHold(agent=agent, held=Rate(x=x, n=6, unit=rounds))
            for agent, x in zip(("jett", "omen"), agent_x, strict=True)
        ],
    )


def overview(total: int, *parts: int) -> dict[str, Any]:
    return {
        "economy": [],
        "maps_played": total,
        "rounds": 0,
        "maps": [{"map": f"m{i}", "maps": rate(n), "rounds": rate(0)} for i, n in enumerate(parts)],
    }


@pytest.mark.parametrize(("left", "flagged"), [(0, False), (1, True), (2, False)])
def test_an_overview_against_its_map_records(left: int, *, flagged: bool) -> None:
    found = inside("overview", overview(5 + left, 3, 2))
    assert any(one_game_left(r) for r in found) is flagged


# a buy kind hidden at n = 1 would leave that round when the rounds are subtracted
def test_an_overview_against_its_buys() -> None:
    body = overview(0) | {
        "rounds": 9,
        "economy": [{"won": rate(n, unit="rounds")} for n in (4, 0, 4)],
    }
    relation = {r.name: r for r in inside("overview", body)}["economy"]
    assert (relation.name, one_game_left(relation)) == ("economy", True)


# the wins left by the buys are one round's result when the hidden buy was one round
def test_an_overview_against_the_wins_of_its_buys() -> None:
    maps = [{"maps": rate(1), "rounds": rate(9, x=5, unit="rounds")}]
    economy = [{"won": rate(n, x=x, unit="rounds")} for n, x in ((4, 2), (0, 0), (5, 2))]
    body = {"maps_played": 1, "rounds": 9, "maps": maps, "economy": economy}
    relation = {r.name: r for r in inside("overview", body)}["economy_won"]
    assert (relation.left, one_game_left(relation)) == (1, True)


def test_an_operator_answer_against_its_buys() -> None:
    side = {"attacker": rate(10, unit="rounds"), "defender": rate(10, unit="rounds")}
    body = {
        "hold": side,
        "by_buy": {"full": rate(8), "half": rate(11)},
        "by_map": [{"hold": rate(20)}],
        "won_with": rate(12),
        "won_without": rate(8),
    }
    assert [(r.name, one_game_left(r)) for r in inside("operator", body)] == [
        ("by_buy", True),
        ("by_map", False),
        ("won", False),
    ]


def test_an_operator_answer_against_its_agents() -> None:
    side = {"attacker": rate(3, unit="rounds"), "defender": rate(3, unit="rounds")}
    by_agent: list[dict[str, Any]] = [
        {"agent": "jett", "held": rate(6, x=3, unit="rounds")},
        {"agent": "omen", "held": rate(6, x=2, unit="rounds")},
    ]
    body: dict[str, Any] = {
        "hold": side,
        "by_buy": {},
        "by_map": [],
        "won_with": rate(6, unit="rounds"),
        "won_without": rate(0, unit="rounds"),
        "by_agent": by_agent,
    }

    relation = next((r for r in inside("operator", body) if r.name == "by_agent"), None)

    assert relation == Relation(
        "by_agent", body["won_with"]["n"], [a["held"] for a in by_agent], "x"
    )


@pytest.mark.parametrize(
    ("agent_x", "hidden_agent"),
    [((3, 2), "omen"), ((4, 2), None), ((3, 1), None)],
)
def test_published_operator_hides_an_agent_only_for_a_one_round_remainder(
    agent_x: tuple[int, int], hidden_agent: str | None
) -> None:
    result = published(operator_answer(agent_x))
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


def test_every_weapon_answer_has_the_operator_relations() -> None:
    side = {"attacker": rate(10, unit="rounds"), "defender": rate(10, unit="rounds")}
    body = {
        "hold": side,
        "by_buy": {"full": rate(8), "half": rate(11)},
        "by_map": [{"hold": rate(20)}],
        "won_with": rate(12),
        "won_without": rate(8),
    }
    for weapon in ("operator_outlaw", "operator_marshal", "operator_odin", "operator_judge"):
        assert [r.name for r in inside(weapon, body)] == ["by_buy", "by_map", "won"]


def test_a_season_against_its_events_and_all_against_its_seasons() -> None:
    def games(**by_window: int) -> list[Any]:
        return [{"team": "t", "window": w, "games": g} for w, g in by_window.items()]

    def remainders(found: list[Any]) -> list[Any]:
        kept = Kept(
            set(),
            {},
            {},
            window_kinds={
                ("t", "2024"): "season",
                ("t", "2025"): "season",
                ("t", "a-2025"): "event",
                ("t", "b-2025"): "event",
            },
            season_events={("t", "2025"): {"a-2025", "b-2025"}},
        )
        return list(window_remainders(found, kept))

    ok = games(all=5, **{"2025": 5, "a-2025": 3, "b-2025": 2})
    assert remainders(ok) == []
    short = games(all=5, **{"2025": 5, "a-2025": 3, "b-2025": 1})
    assert [f.rule for f in remainders(short)] == ["one_game_remainder"]
    assert [f.rule for f in remainders(games(all=5, **{"2024": 2, "2025": 2}))] == [
        "one_game_remainder"
    ]


def habits(seen: int) -> HabitsOut:
    rate_ = Rate(x=1, n=seen, unit=Unit.maps)
    habit = Habit(
        key=HabitKey.pace,
        side=Side.attacker,
        rate=rate_,
        league=rate_,
        seen=rate_,
        repeats=True,
        comp=None,
    )
    return HabitsOut(habits=[habit])


def test_a_hidden_one_map_part_leaves_one_map_by_subtraction_so_the_writer_hides_another() -> None:
    found = published_habits({"": habits(4), "a": habits(3), "b": habits(1)})
    seen = {m: b["habits"][0]["seen"] for m, b in found.items()}
    assert seen["b"]["hidden"]
    assert seen["a"]["hidden"]  # the smallest part still shown goes too
    assert seen[""]["n"] == 4
    assert [one_game_left(r) for r in across_maps(found[""], [found["a"], found["b"]])] == [
        False,
        False,
        False,
    ]


def test_a_rounds_rate_hidden_by_the_remainder_rule_keeps_its_unit() -> None:
    model = OverviewOut(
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
    )
    result = published(model)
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


def vmap(name: str, *, first: int, decider: int, n: int = 5) -> dict[str, Any]:
    def rs(x: int) -> dict[str, Any]:
        return rate(n, x=x, unit="series")

    return {
        "map": name,
        "bans": rs(0),
        "picks": rs(0),
        "first_bans": rs(first),
        "decider": rs(decider),
    }


def veto_body(*maps: dict[str, Any]) -> dict[str, Any]:
    return {"maps": list(maps), "after": [], "usual": [], "thin": True}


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
    published_body = published(out)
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


TREE = [("all", ["2025"]), ("2025", ["a", "b"])]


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


def test_habits_are_compared_on_n_only_and_the_league_never() -> None:
    def body(n: int, league: int) -> dict[str, Any]:
        return {
            "habits": [
                {"key": "pace", "side": "attacker", "rate": rate(n, x=1), "league": rate(league)}
            ]
        }

    found = across_windows("habits", TREE, {"2025": body(5, 9), "a": body(3, 0), "b": body(2, 0)})
    assert [r.name for r in found] == ["2025/habits/('pace', 'attacker')/rate/n"]
    assert not any(one_game_left(r) for r in found)


def test_the_window_tree_is_all_over_seasons_each_season_over_its_events_and_meta_over_all() -> (
    None
):
    kinds = {
        ("t", "2025"): "season",
        ("t", "a"): "event",
        ("t", "patches-1-2"): "meta",
        ("u", "2024"): "season",
    }
    assert window_tree("t", kinds, {("t", "2025"): {"b", "a"}}) == [
        ("all", ["2025"]),
        ("2025", ["a", "b"]),
        ("all", ["patches-1-2"]),
        ("2025", ["patches-1-2"]),
        ("a", ["patches-1-2"]),
    ]


def test_opponent_windows_are_grouped_under_their_base_window() -> None:
    kinds = {
        ("t", "all"): "all",
        ("t", "2025"): "season",
        ("t", "all>b"): "opponent",
        ("t", "all>c"): "opponent",
        ("t", "2025>b"): "opponent",
    }
    tree = window_tree("t", kinds, {})
    assert ("all", ["all>b", "all>c"]) in tree
    assert ("2025", ["2025>b"]) in tree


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


# a map whose bans were hidden across windows still has its picks and deciders published
def test_a_veto_map_with_hidden_bans_still_counts_its_other_parts() -> None:
    a = vmap("a", first=0, decider=2)
    b = vmap("b", first=0, decider=2)
    a["bans"] = {"x": 0, "n": 0, "unit": "series", "hidden": True}
    found = {r.name: one_game_left(r) for r in inside("veto", veto_body(a, b))}
    assert found["decider"]  # 5 series, 2 + 2 shown: one left


def player(x: int, n: int) -> dict[str, Any]:
    return {
        "name": "cid",
        "maps": rate(n, x=x),
        "agents": [{"agent": "jett", "maps": rate(x, x=x)}],
    }


def slice_players(x: int, n: int) -> dict[str, Any]:
    return {"players": [player(x, n)]}


# the maps of a window add up to the window: a slice shown for all but one map leaves that map
def test_a_map_slice_left_alone_leaves_one_map_by_subtraction() -> None:
    bodies = {"": slice_players(5, 5), "lotus": slice_players(4, 4)}
    found = across_slices("players", bodies)
    flagged = {r.name for r in found if one_game_left(r)}
    assert {"/players/('cid',)/maps/n", "/players/('cid',)/maps/x"} <= flagged
    assert [
        r
        for r in across_slices(
            "players", {"": slice_players(5, 5), "a": slice_players(3, 3), "b": slice_players(2, 2)}
        )
        if one_game_left(r)
    ] == []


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
    settle_cells("players", tree, bodies)
    for window in ("all", "cup"):
        by_map = {m: b for (w, m), b in bodies.items() if w == window}
        assert not any(one_game_left(r) for r in across_slices("players", by_map)), window
    for m in ("", "lotus", "bind"):
        by_window = {w: b for (w, mm), b in bodies.items() if mm == m}
        assert not any(one_game_left(r) for r in across_windows("players", tree, by_window)), m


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


KINDS = {
    ("t", "all"): "all",
    ("t", "patches-1-2"): "range",
    ("t", "patches-1-3"): "range",
    ("t", "patches-3-3"): "range",
}
MEMBERS = {
    ("t", "all"): frozenset("abcdef"),
    ("t", "patches-1-2"): frozenset("abcd"),
    ("t", "patches-1-3"): frozenset("abcde"),
    ("t", "patches-3-3"): frozenset("e"),
}


def test_ranges_inside_ranges_are_pairs_in_the_window_tree() -> None:
    tree = window_tree("t", KINDS, {}, MEMBERS)
    assert ("patches-1-3", ["patches-1-2"]) in tree
    assert ("patches-1-3", ["patches-3-3"]) in tree
    assert ("patches-1-2", ["patches-1-3"]) not in tree  # not inside it
    assert ("all", ["patches-1-3"]) in tree


# two ranges that differ by one map: the longer has 5 on the cell, the shorter 4
def test_two_ranges_that_differ_by_one_map_leave_one_game_and_the_larger_cell_is_hidden() -> None:
    bodies = {"patches-1-3": overview(5, 5), "patches-1-2": overview(4, 4)}
    tree = window_tree("t", KINDS, {}, MEMBERS)
    found = across_windows("overview", tree, bodies)
    assert [r.name for r in found if one_game_left(r)]
    settle(found)
    assert not any(one_game_left(r) for r in found)
    assert bodies["patches-1-2"]["maps"][0]["maps"]["hidden"]


def test_two_ranges_that_differ_by_two_maps_stay_as_they_are() -> None:
    bodies = {"patches-1-3": overview(5, 5), "patches-1-2": overview(3, 3)}
    found = across_windows("overview", window_tree("t", KINDS, {}, MEMBERS), bodies)
    assert not any(one_game_left(r) for r in found)


def test_window_counts_of_nested_ranges_follow_the_same_rule() -> None:
    kept = Kept(set(), {}, {}, window_kinds=KINDS, members=MEMBERS)
    found: Any = [
        {"team": "t", "window": w, "games": g}
        for w, g in (("all", 6), ("patches-1-3", 5), ("patches-1-2", 4), ("patches-3-3", 2))
    ]
    assert [f.rule for f in window_remainders(found, kept)] == ["one_game_remainder"] * 2


def test_settle_says_whether_it_hid_a_part() -> None:
    assert settle([Relation("a", 5, [rate(3), rate(1)])]) is True
    assert settle([Relation("a", 5, [rate(3), rate(2)])]) is False
