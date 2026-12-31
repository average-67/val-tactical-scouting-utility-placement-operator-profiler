from collections import Counter

from val_scout.core.numbers.evidence import Share
from val_scout.core.numbers.order import ranked


def test_a_share_is_a_count_and_its_total_only() -> None:
    assert Share(count=7, total=10).model_dump() == {"count": 7, "total": 10}


def test_ranked_breaks_ties_by_name_whatever_the_insertion_order() -> None:
    assert ranked(Counter(["b", "a", "c", "c"])) == [("c", 2), ("a", 1), ("b", 1)]
    assert ranked(Counter(["b", "a"]), 1) == [("a", 1)]
