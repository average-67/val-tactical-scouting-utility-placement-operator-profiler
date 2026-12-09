from datetime import UTC, datetime

from val_scout.core.floor import snap
from val_scout.services.rows import public_keys, slug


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
