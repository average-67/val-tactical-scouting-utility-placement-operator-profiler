from datetime import UTC, date, datetime
from typing import TYPE_CHECKING

from sqlalchemy import func, select

from support import build_db
from val_scout.dao import build_schema
from val_scout.dao.build_reads import units
from val_scout.dao.build_reads.sources import only

if TYPE_CHECKING:
    from pathlib import Path

    from sqlalchemy import Engine

OTHER = {"game_id": "oa1", "series_id": "oa", "team_id": "900", "source": "open_access"}


def with_open_access(path: Path) -> Engine:
    rows = build_db.tables()
    rows["game_team"].append({**OTHER, "map": "lotus", "event": "Other Cup"})
    rows["games"].append({**OTHER, "map": "lotus", "event": "Other Cup"})
    return build_db.write(path, rows)


def test_the_reads_keep_the_grid_rows_unless_a_setting_says_otherwise(tmp_path: Path) -> None:
    engine = with_open_access(tmp_path / "build.duckdb")
    with engine.connect() as db:
        games = {r.game_id for r in units.range_games(db)}
        assert games == {"g1", "g2", "g3", "g4"}
        both = only(build_schema.game_team, ("grid", "open_access"), since=None)
        assert db.execute(select(func.count()).select_from(both)).scalar_one() == 9
        assert (
            db.execute(select(func.count()).select_from(build_schema.game_team)).scalar_one() == 9
        )
    engine.dispose()


def test_a_game_before_since_is_not_read_in_any_table(tmp_path: Path) -> None:
    rows = build_db.tables()
    old = datetime(2024, 6, 1, tzinfo=UTC)
    rows["games"].append({**OTHER, "source": "grid", "map": "lotus", "started_at": old})
    rows["game_team"].append({**OTHER, "source": "grid", "map": "lotus", "started_at": old})
    rows["casts"].append({"game_id": "oa1", "source": "grid"})
    engine = build_db.write(tmp_path / "build.duckdb", rows)
    count = select(func.count())
    with engine.connect() as db:
        for table in (build_schema.games, build_schema.game_team, build_schema.casts):
            total = db.execute(count.select_from(only(table, since=None))).scalar_one()
            kept = db.execute(count.select_from(only(table, since=date(2025, 1, 1)))).scalar_one()
            assert kept == total - 1, table.name
    engine.dispose()
