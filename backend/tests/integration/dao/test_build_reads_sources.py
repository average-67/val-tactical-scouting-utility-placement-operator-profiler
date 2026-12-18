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
        both = only(build_schema.game_team, ("grid", "open_access"))
        assert db.execute(select(func.count()).select_from(both)).scalar_one() == 9
        assert (
            db.execute(select(func.count()).select_from(build_schema.game_team)).scalar_one() == 9
        )
    engine.dispose()
