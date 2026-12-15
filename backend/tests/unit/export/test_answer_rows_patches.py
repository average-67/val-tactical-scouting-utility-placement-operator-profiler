from val_scout.export import kept_rows
from val_scout.export.answer_rows import _patches


def test_patches_list_the_seasons_and_events_they_fall_in() -> None:
    found = [
        kept_rows.Kept("cloud9", "game-1", "haven", "all", "All games", "all"),
        kept_rows.Kept("cloud9", "game-2", "haven", "all", "All games", "all"),
        kept_rows.Kept("cloud9", "game-3", "haven", "all", "All games", "all"),
        kept_rows.Kept("cloud9", "game-4", "haven", "all", "All games", "all"),
        kept_rows.Kept("cloud9", "game-5", "haven", "all", "All games", "all"),
        kept_rows.Kept("cloud9", "game-1", "haven", "2024", "2024", "season"),
        kept_rows.Kept("cloud9", "game-2", "haven", "2024", "2024", "season"),
        kept_rows.Kept("cloud9", "game-3", "haven", "2024", "2024", "season"),
        kept_rows.Kept("cloud9", "game-4", "haven", "2025", "2025", "season"),
        kept_rows.Kept("cloud9", "game-5", "haven", "2025", "2025", "season"),
        kept_rows.Kept("cloud9", "game-1", "haven", "event-a", "Event A", "event"),
        kept_rows.Kept("cloud9", "game-2", "haven", "event-a", "Event A", "event"),
        kept_rows.Kept("cloud9", "game-3", "haven", "event-a", "Event A", "event"),
        kept_rows.Kept("cloud9", "game-4", "haven", "event-b", "Event B", "event"),
        kept_rows.Kept("cloud9", "game-5", "haven", "event-b", "Event B", "event"),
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
        {"patch": "10.01", "played": 2, "seasons": ["2024"], "events": ["event-a"]},
        {
            "patch": "10.02",
            "played": 2,
            "seasons": ["2024", "2025"],
            "events": ["event-a", "event-b"],
        },
        {"patch": "10.03", "played": 1, "seasons": ["2025"], "events": ["event-b"]},
    ]
