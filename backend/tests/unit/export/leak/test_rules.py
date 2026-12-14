from typing import Any

import pytest

from support.relations import KINDS, MEMBERS
from val_scout.core.floor import GRID
from val_scout.export.leak.payload import Known, payload, text_verdict
from val_scout.export.leak.remainders import filter_sums, window_remainders
from val_scout.export.privacy.kept import KeptUnits
from val_scout.export.privacy.relations import window_tree

KNOWN = Known(ids={"79"}, handles=frozenset({"113"}))


def rules(value: object, known: Known = KNOWN) -> list[str]:
    return [f.rule for f in payload("answers", "x", value, known)]


def test_number_like_strings_pass_only_as_season_years_or_known_handles() -> None:
    assert rules({"a": "2025"}) == []
    assert rules({"a": "1130"}) == ["grid_id"]
    assert rules({"a": "113"}) == []
    assert rules({"a": "79"}) == ["grid_id"]


UUID_TEXT = "0f8fad5b-d9cb-469f-a165-70867728950e"


@pytest.mark.parametrize(
    ("text", "verdict"),
    [
        (UUID_TEXT, "grid_id"),
        (UUID_TEXT.upper(), "grid_id"),
        (f"in {UUID_TEXT} here", "grid_id"),
        ("a-" * 18, None),
        ("123\n", "grid_id"),
        ("\u0663\u0664\u0665", "grid_id"),
        ("2025-05-01", "date"),
        ("2025-05-01T10:00", "date"),
        ("202", "grid_id"),
        ("12", None),
        ("", None),
    ],
)
def test_text_verdicts_keep_their_edges(text: str, verdict: str | None) -> None:
    assert text_verdict(text, KNOWN) == verdict


def test_a_hidden_rate_must_hold_no_counts() -> None:
    hidden = {"x": 0, "n": 0, "unit": "rounds", "hidden": True}
    assert rules(hidden) == []
    assert rules({**hidden, "n": 5}) == ["hidden_with_counts"]
    assert rules({**hidden, "x": 1, "n": 1}) == ["one_game_group", "hidden_with_counts"]


def test_a_shrunk_rate_over_a_hidden_rate_leaks_the_count() -> None:
    hidden = {"x": 0, "n": 0, "unit": "rounds", "hidden": True}
    shown = {"x": 3, "n": 9, "unit": "rounds"}
    assert rules({"rate": hidden, "league": shown, "shrunk": 0.4}) == ["hidden_with_counts"]
    assert rules({"rate": shown, "league": hidden, "shrunk": 0.4}) == ["hidden_with_counts"]
    assert rules({"rate": shown, "league": shown, "shrunk": 0.4}) == []
    assert rules({"rate": hidden, "league": shown, "shrunk": None}) == []


def test_a_rate_over_one_game_leaks_whatever_its_unit() -> None:
    assert rules({"x": 1, "n": 1, "unit": "casts"}) == ["one_game_group"]
    assert rules({"x": 1, "n": 2, "unit": "casts"}) == []


def test_a_forbidden_key_counts_only_with_a_value() -> None:
    assert rules({"evidence": [], "game_id": None, "t": None}) == []
    assert rules({"evidence": [["g", 1]]}) == ["forbidden_column"]


# `evidence` is the marker (repeats, history, ...); an evidence list is still a leak
def test_the_evidence_marker_is_not_an_evidence_list() -> None:
    assert rules({"evidence": "history", "test": None}) == []
    assert rules({"evidence": "game-7"}) == ["forbidden_column"]


def test_a_finding_never_carries_the_value() -> None:
    found = payload("answers", "alpha/all", {"by": {"2843071": {"n": 3}}}, KNOWN)
    assert [(f.where, f.rule) for f in found] == [("alpha/all.by", "grid_id")]


def test_a_map_layer_finer_than_the_floor_grid_is_found() -> None:
    layer = {"grid": GRID, "columns": ["cell", "count"], "rows": [[3, 8]], "names": {}}
    assert rules(layer) == []
    assert rules(layer | {"grid": GRID + 1}) == ["fine_grid"]
    assert rules({"spots": [], "grid": GRID * 2}) == ["fine_grid"]


def test_the_scan_finds_all_maps_filter_values_that_are_not_the_sum_of_the_maps() -> None:
    def values(n: int) -> dict:
        return {"values": [{"kind": "player", "value": "p", "played": n}], "windows": []}

    assert filter_sums({"": values(5), "ascent": values(2), "bind": values(3)})
    assert not filter_sums({"": values(6), "ascent": values(2), "bind": values(3)})


def test_filter_window_sums_allow_safe_omissions_but_not_one_map() -> None:
    def body(*windows: tuple[str, int]) -> dict:
        return {
            "values": [],
            "windows": [{"value": window, "played": played} for window, played in windows],
        }

    assert filter_sums({"": body(("all", 5), ("last-5", 5)), "lotus": body(("all", 5))})
    assert not filter_sums(
        {"": body(("all", 5), ("last-5", 5)), "lotus": body(("all", 5), ("last-5", 4))}
    )


def test_a_season_against_its_events_and_all_against_its_seasons() -> None:
    def games(**by_window: int) -> list[Any]:
        return [{"team": "t", "window": w, "games": g} for w, g in by_window.items()]

    def remainders(found: list[Any]) -> list[Any]:
        kept = KeptUnits(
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


def test_window_counts_of_nested_ranges_follow_the_same_rule() -> None:
    kept = KeptUnits(set(), {}, {}, window_kinds=KINDS, members=MEMBERS)
    found: Any = [
        {"team": "t", "window": w, "games": g}
        for w, g in (("all", 6), ("patches-1-3", 5), ("patches-1-2", 4), ("patches-3-3", 2))
    ]
    assert [f.rule for f in window_remainders(found, kept)] == ["one_game_remainder"] * 2


def test_the_kept_tree_is_built_once_and_equals_the_window_tree() -> None:
    kept = KeptUnits(set(), {}, {}, window_kinds=KINDS, members=MEMBERS)
    tree = kept.tree("t")
    assert kept.tree("t") is tree
    assert tree == window_tree("t", kept.window_kinds, kept.season_events, kept.members)
