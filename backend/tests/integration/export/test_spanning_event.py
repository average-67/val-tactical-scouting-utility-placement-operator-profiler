# An event without a year in its name can span two seasons: its unit of 2 maps then puts 1 map in
# each season, and the event minus a season would give one map back.

from collections import Counter
from datetime import UTC, datetime
from typing import TYPE_CHECKING

from support import build_db
from val_scout.export import kept_rows

if TYPE_CHECKING:
    from pathlib import Path


def test_a_unit_slice_of_one_map_in_a_season_is_left_out_of_every_window(tmp_path: Path) -> None:
    base = build_db.tables()
    rows = {n: [r for r in f if r.get("game_id", "g1") in {"g1", "g2"}] for n, f in base.items()}
    rows["series_team"] = [r for r in base["series_team"] if r["series_id"] == "s1"]
    rows["vetoes"] = [r for r in base["vetoes"] if r["series_id"] == "s1"]
    # no year in the name: g1 is in 2025 and g2 in 2026
    for name in ("games", "game_team", "series_team"):
        for r in rows[name]:
            r["event"] = "Cup"
            if r.get("game_id") == "g2":
                r["started_at"] = datetime(2026, 1, 2, tzinfo=UTC)
    engine = build_db.write(tmp_path / "b.duckdb", rows)
    try:
        with engine.connect() as conn:
            found = kept_rows.windows(conn)
    finally:
        engine.dispose()
    sizes = Counter((k.team, k.window) for k in found)
    assert [(k, n) for k, n in sizes.items() if n == 1] == []
