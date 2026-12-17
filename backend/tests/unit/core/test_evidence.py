from collections import Counter

from val_scout.core.evidence import THIN, Claimed, Evidence, Rate, wilson
from val_scout.core.order import ranked
from val_scout.schemas.enums import Unit


def test_rate_carries_its_sample_and_range() -> None:
    r = Rate(x=3, n=4, unit=Unit.rounds)
    assert (r.low, r.high) == (0.301, 0.954)
    assert r.model_dump()["x"] == 3


def test_empty_rate_has_no_bounds() -> None:
    r = Rate(x=0, n=0, unit=Unit.rounds)
    assert (r.low, r.high) == (None, None)
    assert wilson(0, 0) == (None, None)


def test_wilson_at_the_edges() -> None:
    assert (Rate(x=0, n=5, unit=Unit.rounds).low, Rate(x=0, n=5, unit=Unit.rounds).high) == (
        0.0,
        0.434,
    )
    assert (Rate(x=5, n=5, unit=Unit.rounds).low, Rate(x=5, n=5, unit=Unit.rounds).high) == (
        0.566,
        1.0,
    )
    assert (wilson(1, 1)[0] or 0) < (wilson(10, 10)[0] or 0)  # more games, narrower range


def test_ranked_breaks_ties_by_name() -> None:
    assert ranked(Counter({"b": 2, "a": 2, "c": 5})) == [("c", 5), ("a", 2), ("b", 2)]
    assert ranked(Counter({"b": 2, "a": 2}), 1) == [("a", 2)]
    assert ranked(Counter(["b", "a", "b", "a"])) == ranked(Counter(["a", "b", "a", "b"]))


def test_thin_gate() -> None:
    assert THIN == 8


def test_thin_is_one_rule_on_the_sample() -> None:
    assert Rate(x=7, n=7, unit=Unit.rounds).thin
    assert not Rate(x=0, n=8, unit=Unit.rounds).thin
    assert Rate(x=3, n=4, unit=Unit.rounds).model_dump()["thin"] is True


def test_claimed_is_flat_and_its_test_is_optional() -> None:
    assert list(Evidence) == ["repeats", "history", "estimated", "untested"]
    got = Claimed(evidence=Evidence.history)
    assert got.model_dump() == {"evidence": "history", "test": None}
    assert Claimed(evidence="repeats", test="habit.comp").test == "habit.comp"


def test_the_series_count_is_left_out_unless_it_is_counted() -> None:
    assert "series_count" not in Rate(x=1, n=2, unit=Unit.maps).model_dump(mode="json")
    counted = Rate(x=3, n=8, unit=Unit.maps, series_count=2)
    assert counted.model_dump(mode="json")["series_count"] == 2
