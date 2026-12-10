import json
from pathlib import Path
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    import pytest

from val_scout.ingest.game import FeedReader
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


def test_feed_updates_state_from_envelopes_without_scouting_events(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    game = {
        "id": "g",
        "teams": [
            {
                "id": "A",
                "side": "defender",
                "players": [
                    {
                        "id": "p1",
                        "inventory": {"items": [{"id": "classic"}]},
                    }
                ],
            },
            {"id": "B", "side": "attacker", "players": []},
        ],
    }
    events = [
        {
            "type": "game-started-round",
            "includesFullState": True,
            "seriesState": {"games": [game]},
            "actor": {"id": "g", "stateDelta": {"segments": [{"sequenceNumber": 1}]}},
        },
        {
            "type": "player-changed-loadout",
            "includesFullState": False,
            "seriesState": {
                "games": [
                    {
                        "id": "g",
                        "teams": [
                            {
                                "id": "A",
                                "players": [
                                    {
                                        "id": "p1",
                                        "inventory": {"items": [{"id": "operator"}]},
                                    }
                                ],
                            }
                        ],
                    }
                ]
            },
        },
        {"type": "round-ended-freezetime"},
    ]
    lines = [
        json.dumps({"occurredAt": "2025-01-01T00:00:00Z", "events": [event]}, separators=(",", ":"))
        for event in events
    ]
    monkeypatch.setattr("val_scout.ingest.stream.lines", lambda _: iter(lines))

    reader = FeedReader("s", {"g"})
    reader.feed(Path("synthetic.jsonl.zst"))

    assert [row["sniper"] for row in reader.rows().loadouts] == ["operator"]
