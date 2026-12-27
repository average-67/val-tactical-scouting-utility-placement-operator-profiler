import pytest

from val_scout.core.floor import GRID
from val_scout.export.leak.payload import Known, payload, text_verdict
from val_scout.schemas.spots import Wall

KNOWN = Known(ids={"79"}, names=frozenset({"113", "555", "79"}))


def rules(value: object, known: Known = KNOWN) -> list[str]:
    return [f.rule for f in payload("answers", "x", value, known)]


def test_number_like_strings_pass_only_as_season_years_or_public_names() -> None:
    assert rules({"a": "2025"}) == []
    assert rules({"a": "1130"}) == ["grid_id"]
    assert rules({"a": "113"}) == []
    assert rules({"name": "555"}) == []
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


def test_a_share_over_one_game_is_not_a_finding() -> None:
    assert rules({"count": 1, "total": 1}) == []


def test_a_forbidden_key_counts_only_with_a_value() -> None:
    assert rules({"game_id": None, "t": None}) == []
    assert rules({"game_id": "g"}) == ["forbidden_column"]
    assert rules({"round": 4}) == ["forbidden_column"]


# `evidence` is the list of rounds behind a spot; no answer serves one
def test_an_evidence_key_with_a_value_is_a_leak() -> None:
    assert rules({"evidence": "game-7"}) == ["forbidden_column"]


def test_a_spot_with_a_wall_passes() -> None:
    wall = Wall(from_cell=1, end_cell=2, length_m=3.0).model_dump(mode="json")
    assert rules({"spots": [{"aim": {"wall": wall}}]}) == []


@pytest.mark.parametrize("value", [["estimated"], "round 4", {"a": 1}])
def test_evidence_beyond_the_fixed_mark_is_a_leak(value: object) -> None:
    assert "forbidden_column" in rules({"evidence": value})


def test_a_raw_position_is_refused() -> None:
    assert rules({"x": 123, "y": 456}) == ["forbidden_column"] * 2
    assert rules({"columns": ["x", "y"], "rows": [[123, 456]]}) == ["forbidden_column"]


@pytest.mark.parametrize(
    "value",
    [
        {"cell": 400},
        {"to_cell": -1},
        {"spot_cell": 12.5},
        {"u": 0.4321},
        {"v": [0.025, 1250]},
        {"columns": ["cell", "count"], "rows": [[4250, 1]]},
    ],
)
def test_a_place_off_the_grid_is_found(value: object) -> None:
    assert rules(value) == ["fine_grid"]


def test_grid_places_and_a_player_named_like_an_axis_pass() -> None:
    assert rules({"cell": 399, "to_cell": None, "u": 0.975, "v": [0.025, 0.525]}) == []
    assert rules({"players": {"vy": {"played": 3}, "v": {"played": 1}}}) == []


def test_a_finding_never_carries_the_value() -> None:
    found = payload("answers", "alpha/all", {"by": {"2843071": {"n": 3}}}, KNOWN)
    assert [(f.where, f.rule) for f in found] == [("alpha/all.by", "grid_id")]


def test_a_map_layer_finer_than_the_floor_grid_is_found() -> None:
    layer = {"grid": GRID, "columns": ["cell", "count"], "rows": [[3, 8]], "names": {}}
    assert rules(layer) == []
    assert rules(layer | {"grid": GRID + 1}) == ["fine_grid"]
    assert rules({"spots": [], "grid": GRID * 2}) == ["fine_grid"]
