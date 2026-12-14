# The maps against each opponent: no total minus its shown parts may be one map.

from val_scout.export.privacy.relations import map_relations, one_map_left
from val_scout.export.privacy.settle import settle_opponent_maps

TOTALS = {"": 5, "lotus": 5}


def entry(team: str, maps: int, on: int) -> dict:
    return {"team": team, "played": maps, "by_map": [{"map": "lotus", "played": on}]}


def test_a_window_left_with_one_map_hides_the_smallest_opponent() -> None:
    entries = [entry("a", 2, 2), entry("b", 2, 2)]  # 5 - 4 = one map against nobody listed
    settle_opponent_maps(map_relations(entries, TOTALS.__getitem__))
    assert [e["played"] for e in entries] == [None, 2]
    assert [e["by_map"][0]["played"] for e in entries] == [None, 2]
    assert not any(one_map_left(r) for r in map_relations(entries, TOTALS.__getitem__))


def test_counts_that_leave_none_or_two_stay() -> None:
    for entries in ([entry("a", 3, 3), entry("b", 2, 2)], [entry("a", 3, 3)]):
        settle_opponent_maps(map_relations(entries, TOTALS.__getitem__))
        assert all(e["played"] is not None for e in entries)


def test_an_opponent_whose_maps_per_map_leave_one_hides_the_map() -> None:
    entries = [entry("a", 3, 2)]
    settle_opponent_maps(map_relations(entries, {"": 3, "lotus": 3}.__getitem__))
    assert entries[0]["by_map"][0]["played"] is None
