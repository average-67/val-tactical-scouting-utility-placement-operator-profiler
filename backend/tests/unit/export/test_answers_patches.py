from val_scout.export import keep
from val_scout.export.answers import _patches


def test_patches_list_the_seasons_and_events_they_fall_in() -> None:
    found = [
        keep.Kept("cloud9", "game-1", "haven", "all", "All games", "all"),
        keep.Kept("cloud9", "game-2", "haven", "all", "All games", "all"),
        keep.Kept("cloud9", "game-3", "haven", "all", "All games", "all"),
        keep.Kept("cloud9", "game-4", "haven", "all", "All games", "all"),
        keep.Kept("cloud9", "game-5", "haven", "all", "All games", "all"),
        keep.Kept("cloud9", "game-1", "haven", "2024", "2024", "season"),
        keep.Kept("cloud9", "game-2", "haven", "2024", "2024", "season"),
        keep.Kept("cloud9", "game-3", "haven", "2024", "2024", "season"),
        keep.Kept("cloud9", "game-4", "haven", "2025", "2025", "season"),
        keep.Kept("cloud9", "game-5", "haven", "2025", "2025", "season"),
        keep.Kept("cloud9", "game-1", "haven", "event-a", "Event A", "event"),
        keep.Kept("cloud9", "game-2", "haven", "event-a", "Event A", "event"),
        keep.Kept("cloud9", "game-3", "haven", "event-a", "Event A", "event"),
        keep.Kept("cloud9", "game-4", "haven", "event-b", "Event B", "event"),
        keep.Kept("cloud9", "game-5", "haven", "event-b", "Event B", "event"),
    ]

    assert _patches(
        found,
        {
            "game-1": "10.01",
            "game-2": "10.01",
            "game-3": "10.02",
            "game-4": "10.02",
            "game-5": "10.03",
        },
    ) == [
        {"patch": "10.01", "games": 2, "seasons": ["2024"], "events": ["event-a"]},
        {
            "patch": "10.02",
            "games": 2,
            "seasons": ["2024", "2025"],
            "events": ["event-a", "event-b"],
        },
    ]
