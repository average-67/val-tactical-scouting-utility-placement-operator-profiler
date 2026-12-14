from typing import Any

import pytest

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
from val_scout.export.privacy.relations import (
    Relation,
    across_league_windows,
    across_slices,
    across_windows,
    inside,
    one_game_left,
    window_relations,
    window_tree,
)
from val_scout.export.privacy.settle import settle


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
    body = {"maps_played": 1, "rounds": 9, "maps": maps, "economy": economy, "sides": []}
    relation = {r.name: r for r in inside("overview", body)}["economy_won"]
    assert (relation.left, one_game_left(relation)) == (1, True)


# the two sides are the window's rounds and wins: a side hidden leaves the other's one round
def test_an_overview_against_its_sides() -> None:
    maps = [{"maps": rate(1), "rounds": rate(9, x=5, unit="rounds")}]
    sides = [{"rounds": rate(n, x=x, unit="rounds")} for n, x in ((4, 2), (4, 3))]
    body = {"maps_played": 1, "rounds": 9, "maps": maps, "economy": [], "sides": sides}
    found = {r.name: r for r in inside("overview", body)}
    assert [(found[k].left, one_game_left(found[k])) for k in ("sides", "sides_won")] == [
        (1, True),
        (0, False),
    ]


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


def holder_row(key: str, name: str, *, held: int, side: int = 0, duels: int = 0) -> dict[str, Any]:
    def rounds(x: int, n: int) -> dict[str, Any]:
        return rate(n, x=x, unit="rounds")

    return {
        key: name,
        "held": rounds(held, 6),
        "maps": rate(3, x=2),
        "hold": {"attacker": rounds(side, 5), "defender": rounds(0, 5)},
        "by_buy": {"full": rounds(side, 5), "eco": rounds(0, 5)},
        "won_with": rounds(0, held),
        "won_without": rounds(0, 6 - held),
        "opening_duels": rounds(duels, duels + 1),
    }


def holder_body(agents: list[dict[str, Any]], players: list[dict[str, Any]]) -> dict[str, Any]:
    side = {"attacker": rate(5, x=5, unit="rounds"), "defender": rate(5, unit="rounds")}
    return {
        "hold": side,
        "by_buy": {"full": rate(5, x=5, unit="rounds"), "eco": rate(5, unit="rounds")},
        "by_map": [],
        "won_with": rate(6, unit="rounds"),
        "won_without": rate(0, unit="rounds"),
        "opening_duels": rate(4, x=4, unit="rounds"),
        "by_agent": agents,
        "by_player": players,
    }


def test_an_operator_answer_against_its_agents() -> None:
    agents = [holder_row("agent", "jett", held=3), holder_row("agent", "omen", held=2)]
    body = holder_body(agents, [])

    found = {r.name: r for r in inside("operator", body)}

    assert found["by_agent"] == Relation(
        "by_agent", body["won_with"]["n"], [a["held"] for a in agents], "x"
    )
    # the side, buy, win and duel counts of the team over the listed holders': per side and per buy
    assert {n for n in found if n.startswith("by_agent")} == {
        "by_agent",
        "by_agent/won",
        "by_agent/attacker",
        "by_agent/defender",
        "by_agent/full",
        "by_agent/eco",
        "by_agent/duels/n",
        "by_agent/duels/x",
    }


# 5 rounds held on attack, 4 by the listed holders: the unlisted ones held the other round
def test_a_one_round_remainder_per_side_or_buy_is_found_and_hiding_the_part_repairs_it() -> None:
    agents = [holder_row("agent", "jett", held=4, side=4), holder_row("agent", "omen", held=2)]
    body = holder_body(agents, [])
    found = {r.name: r for r in inside("operator", body)}
    assert [n for n, r in found.items() if one_game_left(r)] == [
        "by_agent/attacker",
        "by_agent/full",
    ]

    settle(list(found.values()))

    assert agents[0]["hold"]["attacker"]["hidden"]
    assert not any(one_game_left(r) for r in inside("operator", body))


# a remainder that subtracted no shown count is the team's own published count
def test_a_remainder_with_no_shown_part_is_the_teams_count_and_not_flagged() -> None:
    body = holder_body([holder_row("agent", "jett", held=3)], [])
    body["hold"]["defender"] = rate(5, x=1, unit="rounds")  # the team's one round, no part shows it
    found = {r.name: r for r in inside("operator", body)}
    assert found["by_agent/defender"].left == 1
    assert not one_game_left(found["by_agent/defender"])


# the agent rows and the player rows count the same rounds
def test_the_agent_rows_and_the_player_rows_differ_by_none_or_two_or_more() -> None:
    agents = [holder_row("agent", "jett", held=5)]
    players = [holder_row("player", "ann", held=4)]
    found = {r.name: r for r in inside("operator", holder_body(agents, players))}
    assert one_game_left(found["by_agent/by_player"])
    assert not one_game_left(found["by_player/by_agent"])
    players = [holder_row("player", "ann", held=6)]
    found = {r.name: r for r in inside("operator", holder_body(agents, players))}
    assert one_game_left(found["by_player/by_agent"])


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


def test_site_read_league_cells_are_checked_across_nested_windows() -> None:
    def body(rounds: int) -> dict[str, Any]:
        return {
            "cells": [
                {
                    "by_s": 20,
                    "area": "east",
                    "rounds": rate(rounds, x=rounds, unit="rounds"),
                    "hits": [],
                }
            ],
            "league": [
                {
                    "by_s": 20,
                    "area": "east",
                    "rounds": rate(rounds, x=rounds, unit="rounds"),
                    "hits": [],
                }
            ],
        }

    found = window_relations(
        "site_read",
        [("2025", ["last-5"])],
        {"2025": body(10), "last-5": body(9)},
        {"2025": "2025", "last-5": "2025"},
    )

    assert any("league" in relation.name and one_game_left(relation) for relation in found)
    league_relations = across_league_windows(
        "site_read",
        [("2025", ["last-5"])],
        {"2025": body(10), "last-5": body(9)},
        {"2025": "2025", "last-5": "2025"},
    )
    assert league_relations
    assert all("league" in relation.name for relation in league_relations)
    different_population = window_relations(
        "site_read",
        [("2025", ["last-5"])],
        {"2025": body(10), "last-5": body(9)},
        {"2025": "2025", "last-5": "2024"},
    )
    assert not any(
        "league" in relation.name and one_game_left(relation) for relation in different_population
    )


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


# a map whose bans were hidden across windows still has its picks and deciders published
def test_a_veto_map_with_hidden_bans_still_counts_its_other_parts() -> None:
    a = vmap("a", first=0, decider=2)
    b = vmap("b", first=0, decider=2)
    a["bans"] = {"x": 0, "n": 0, "unit": "series", "hidden": True}
    found = {r.name: one_game_left(r) for r in inside("veto", veto_body(a, b))}
    assert found["decider"]  # 5 series, 2 + 2 shown: one left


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


def test_ranges_inside_ranges_are_pairs_in_the_window_tree() -> None:
    tree = window_tree("t", KINDS, {}, MEMBERS)
    assert ("patches-1-3", ["patches-1-2"]) in tree
    assert ("patches-1-3", ["patches-3-3"]) in tree
    assert ("patches-1-2", ["patches-1-3"]) not in tree  # not inside it
    assert ("all", ["patches-1-3"]) in tree


def test_two_ranges_that_differ_by_two_maps_stay_as_they_are() -> None:
    bodies = {"patches-1-3": overview(5, 5), "patches-1-2": overview(3, 3)}
    found = across_windows("overview", window_tree("t", KINDS, {}, MEMBERS), bodies)
    assert not any(one_game_left(r) for r in found)
