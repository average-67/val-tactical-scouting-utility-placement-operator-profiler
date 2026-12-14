import copy
import json
import random
from pathlib import Path
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    import pytest

from val_scout.ingest.game import FeedReader
from val_scout.ingest.rows import series_rows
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
    monkeypatch.setattr("val_scout.ingest.game.lines", lambda _: iter(lines))

    reader = FeedReader("s", {"g"})
    reader.feed(Path("synthetic.jsonl.zst"))

    assert [row["sniper"] for row in series_rows(reader).loadouts] == ["operator"]


def test_lazy_state_matches_merging_every_event() -> None:
    rng = random.Random(7)  # noqa: S311 - a seeded test sequence

    def event() -> dict:
        ids = rng.sample("ABC", rng.randint(1, 3))
        teams = [{"id": t, "score": rng.randint(0, 9)} for t in ids]
        return {
            "includesFullState": rng.random() < 0.1,
            "seriesState": {
                "games": [{"id": rng.choice("gh"), "n": rng.randint(0, 9), "teams": teams}]
            },
        }

    tracker, eager, counts = StateTracker(), {}, [0, 0]
    for _ in range(300):
        events = [event() for _ in range(rng.randint(1, 2))]
        for e in events:
            if e["includesFullState"]:
                eager = copy.deepcopy(e["seriesState"])
            else:
                merge(eager, copy.deepcopy(e["seriesState"]))
            counts[not e["includesFullState"]] += 1
        if rng.random() < 0.5:
            tracker.defer(json.dumps({"events": events}, separators=(",", ":")))
        else:
            for e in events:
                tracker.apply(copy.deepcopy(e))
        if rng.random() < 0.3:
            assert [tracker.game(g) for g in "gh"] == [
                next((x for x in eager.get("games", []) if x["id"] == g), None) for g in "gh"
            ]
    assert (tracker.full, tracker.partial) == tuple(counts)


def _read_state(
    monkeypatch: pytest.MonkeyPatch, events: list[dict], separators: tuple[str, str] | None = None
) -> FeedReader:
    lines = [
        json.dumps({"occurredAt": "2025-01-01T00:00:00Z", "events": [e]}, separators=separators)
        for e in events
    ]
    monkeypatch.setattr("val_scout.ingest.game.lines", lambda _: iter(lines))
    reader = FeedReader("s", {"g"})
    reader.feed(Path("synthetic.jsonl.zst"))
    return reader


# the counts of lines the reader does not parse must not depend on how the JSON is written
def test_state_counts_do_not_depend_on_the_json_formatting(monkeypatch: pytest.MonkeyPatch) -> None:
    games = {"games": [{"id": "g"}]}
    events = [
        {"type": "player-pickedUp-item", "includesFullState": False, "seriesState": games},
        {"type": "player-dropped-item", "includesFullState": True, "seriesState": games},
        {"type": "player-dropped-item", "includesFullState": True, "seriesState": {}},  # no state
        {"type": "player-dropped-item", "seriesState": games},  # no flag: a partial state
        {"type": "player-dropped-item", "includesFullState": False, "seriesState": None},
    ]
    compact = _read_state(monkeypatch, events, (",", ":")).state
    spaced = _read_state(monkeypatch, events).state
    assert (compact.full, compact.partial) == (spaced.full, spaced.partial) == (1, 2)
