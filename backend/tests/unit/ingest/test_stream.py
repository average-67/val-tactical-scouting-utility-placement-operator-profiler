from val_scout.ingest.stream import StateTracker, merge


def test_merge_and_state_tracker() -> None:
    base = {"games": [{"id": "g", "teams": [{"id": "A", "side": "defender", "score": 1}]}]}
    merge(base, {"games": [{"id": "g", "teams": [{"id": "A", "score": 2}, {"id": "B"}]}]})
    team = base["games"][0]["teams"]
    assert team[0] == {"id": "A", "side": "defender", "score": 2}  # side kept: not a deletion
    assert [t["id"] for t in team] == ["A", "B"]
    tracker = StateTracker()
    tracker.apply({"includesFullState": True, "seriesState": base})
    tracker.apply({"includesFullState": False, "seriesState": {"games": [{"id": "g", "map": "x"}]}})
    assert (tracker.game("g") or {})["map"] == "x"
    assert (tracker.game("g") or {})["teams"][0]["side"] == "defender"
    tracker.apply({"includesFullState": True, "seriesState": {"games": [{"id": "h"}]}})
    assert tracker.game("g") is None  # a full state replaces
    assert (tracker.full, tracker.partial) == (2, 1)
