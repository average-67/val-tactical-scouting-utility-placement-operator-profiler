from datetime import UTC, datetime

from val_scout.core.floor import snap
from val_scout.services.rows import handle, public_keys, slug


def test_snap_puts_every_value_on_a_cell_centre() -> None:
    assert [snap(v) for v in (0, 499.9, 500, -1)] == [250, 250, 750, -250]


def test_public_keys_take_the_latest_name_and_stay_unique() -> None:
    old, new = datetime(2025, 1, 1, tzinfo=UTC), datetime(2026, 1, 1, tzinfo=UTC)
    names = [
        ("1", "Cloud9", old),
        ("2", "Cloud9", old),
        ("3", "Old Name", old),
        ("3", "New Name", new),
        ("4", "Undated", None),
        ("4", "Dated", old),
    ]
    assert public_keys(names, slug) == {
        "1": "cloud9",
        "2": "cloud9-2",
        "3": "new-name",
        "4": "dated",
    }


def test_public_keys_skip_suffixes_already_used_by_another_name() -> None:
    teams = [
        ("1", "X 2", None),
        ("2", "X", None),
        ("3", "X", None),
    ]
    players = [
        ("1", "X-2", None),
        ("2", "X", None),
        ("3", "X", None),
    ]

    assert public_keys(teams, slug) == {"1": "x-2", "2": "x", "3": "x-3"}
    assert public_keys(players, handle) == {"1": "X-2", "2": "X", "3": "X-3"}
