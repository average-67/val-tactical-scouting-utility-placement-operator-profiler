from val_scout.core.floor import GRID
from val_scout.export.check import Known, _filter_sums, payload

KNOWN = Known(ids={"79"}, handles=frozenset({"113"}))


def rules(value: object, known: Known = KNOWN) -> list[str]:
    return [f.rule for f in payload("answers", "x", value, known)]


def test_number_like_strings_pass_only_as_season_years_or_known_handles() -> None:
    assert rules({"a": "2025"}) == []
    assert rules({"a": "1130"}) == ["grid_id"]
    assert rules({"a": "113"}) == []
    assert rules({"a": "79"}) == ["grid_id"]


def test_a_hidden_rate_must_hold_no_counts() -> None:
    hidden = {"x": 0, "n": 0, "unit": "rounds", "hidden": True}
    assert rules(hidden) == []
    assert rules({**hidden, "n": 5}) == ["hidden_with_counts"]
    assert rules({**hidden, "x": 1, "n": 1}) == ["one_game_group", "hidden_with_counts"]


def test_a_rate_over_one_game_leaks_whatever_its_unit() -> None:
    assert rules({"x": 1, "n": 1, "unit": "casts"}) == ["one_game_group"]
    assert rules({"x": 1, "n": 2, "unit": "casts"}) == []


def test_a_forbidden_key_counts_only_with_a_value() -> None:
    assert rules({"evidence": [], "game_id": None, "t": None}) == []
    assert rules({"evidence": [["g", 1]]}) == ["forbidden_column"]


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
        return {"values": [{"kind": "player", "value": "p", "games": n}], "windows": []}

    assert _filter_sums({"": values(5), "ascent": values(2), "bind": values(3)})
    assert not _filter_sums({"": values(6), "ascent": values(2), "bind": values(3)})
