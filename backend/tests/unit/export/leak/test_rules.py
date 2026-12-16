import pytest

from val_scout.core.floor import GRID
from val_scout.export.leak.payload import Known, payload, text_verdict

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
        ("202", "grid_id"),
        ("12", None),
        ("", None),
    ],
)
def test_text_verdicts_keep_their_edges(text: str, verdict: str | None) -> None:
    assert text_verdict(text, KNOWN) == verdict


def test_rates_over_one_game_and_hidden_flags_are_not_findings() -> None:
    assert rules({"x": 1, "n": 1, "unit": "casts"}) == []
    assert rules({"x": 0, "n": 0, "unit": "rounds", "hidden": True}) == []


def test_a_forbidden_key_counts_only_with_a_value() -> None:
    assert rules({"game_id": None, "t": None}) == []
    assert rules({"game_id": "g"}) == ["forbidden_column"]
    assert rules({"round": 4}) == ["forbidden_column"]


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
