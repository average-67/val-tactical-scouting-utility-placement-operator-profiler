from collections import Counter

from val_scout.core.evidence import THIN, Evidence, Share
from val_scout.core.order import ranked


def test_share_carries_its_count_and_total_only() -> None:
    assert Share(count=3, total=4).model_dump() == {"count": 3, "total": 4}


def test_an_empty_share_is_zero_of_zero() -> None:
    assert Share(count=0, total=0).model_dump() == {"count": 0, "total": 0}


def test_ranked_breaks_ties_by_name() -> None:
    assert ranked(Counter({"b": 2, "a": 2, "c": 5})) == [("c", 5), ("a", 2), ("b", 2)]
    assert ranked(Counter({"b": 2, "a": 2}), 1) == [("a", 2)]
    assert ranked(Counter(["b", "a", "b", "a"])) == ranked(Counter(["a", "b", "a", "b"]))


def test_thin_gate() -> None:
    assert THIN == 8


def test_evidence_is_an_internal_marker_of_four_states() -> None:
    assert list(Evidence) == ["repeats", "history", "estimated", "untested"]
