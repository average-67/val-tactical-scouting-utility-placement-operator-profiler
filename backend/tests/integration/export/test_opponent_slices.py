# The Operator against one opponent: stored under the window with the opponent in the key, only for
# the windows an opponent slices (all, a season, the meta window), and read by the leak scan in
# its own window.

from typing import TYPE_CHECKING

from sqlalchemy import text

from val_scout.dao.engine import connect
from val_scout.export.leak.scan import scan

if TYPE_CHECKING:
    from pathlib import Path

    from val_scout.export.leak.payload import Known


def _rows(app_db: Path) -> list[tuple[str, str, str, str, str, dict]]:
    app = connect(app_db, read_only=True)
    try:
        with app.connect() as db:
            found = db.execute(
                text(
                    'SELECT feature, team, "window", opponent, map, payload FROM answers '
                    "WHERE opponent <> '' AND feature LIKE 'operator%' ORDER BY 1, 2, 3, 4, 5"
                )
            )
            return [(*r[:5], r[5]) for r in found]
    finally:
        app.dispose()


def test_the_operator_is_stored_per_opponent_in_the_windows_that_slice(app_db: Path) -> None:
    found = _rows(app_db)
    keys = {(f, t, w, o, m) for f, t, w, o, m, _ in found}
    assert ("operator", "alpha", "all", "beta", "") in keys
    assert ("operator", "alpha", "all", "beta", "lotus") in keys
    assert ("operator", "beta", "all", "alpha", "") in keys
    assert {w for _, _, w, _, _ in keys} <= {"all", "2025"}  # an event is not sliced
    assert not any(m == "ascent" for *_, m in keys)  # a unit of one map is left out


def test_a_slice_over_every_game_equals_its_window(app_db: Path) -> None:
    # Alpha and Beta only play each other: the slice is the window, so the answers are equal
    app = connect(app_db, read_only=True)
    try:
        with app.connect() as db:
            both = db.execute(
                text(
                    "SELECT a.payload = b.payload FROM answers a JOIN answers b "
                    "ON a.feature = b.feature AND a.team = b.team AND a.map = b.map "
                    'AND a."window" = b."window" '
                    "WHERE a.feature = 'operator' AND a.team = 'alpha' AND a.\"window\" = 'all' "
                    "AND a.opponent = '' AND b.opponent = 'beta' AND a.map = 'lotus'"
                )
            ).scalars()
            assert list(both) == [True]
    finally:
        app.dispose()


def test_the_scan_reads_a_slice_in_its_own_window(app_db: Path, known: Known) -> None:
    app = connect(app_db, read_only=True)
    try:
        assert scan(app, known) == []
    finally:
        app.dispose()
