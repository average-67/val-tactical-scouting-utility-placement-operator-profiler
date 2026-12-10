from typing import TYPE_CHECKING

from sqlalchemy import func, select

from val_scout.dao.build_schema import metadata
from val_scout.dao.engine import connect
from val_scout.ingest.build import ingest

if TYPE_CHECKING:
    from pathlib import Path

DERIVED = ("game_team", "team_round", "series_team", "comps", "casts")


def test_ingest_writes_every_table_of_the_build_database(grid_dir: Path, tmp_path: Path) -> None:
    db = tmp_path / "build.duckdb"
    for _ in range(2):  # a second run replaces the rows
        ingest(grid_dir, db, workers=1)
    engine = connect(db, read_only=True)
    try:
        with engine.connect() as con:
            for name in (*DERIVED, "games", "rosters", "rounds", "kills", "ingest_report"):
                table = metadata.tables[name]
                sources = con.execute(select(table.c.source)).scalars().all()
                assert sources, name
                assert set(sources) == {"grid"}, name
            assert len(con.execute(select(metadata.tables["kills"])).all()) == 1
            gt = metadata.tables["game_team"]
            teams = con.execute(select(gt.c.team_id)).scalars().all()
            assert teams == sorted(teams)  # stored in the order queries read it
    finally:
        engine.dispose()
    assert (tmp_path / "ingest_report.json").is_file()


def test_ingest_report_is_stored(db2: Path) -> None:
    r = metadata.tables["ingest_report"].c
    engine = connect(db2, read_only=True)
    try:
        with engine.connect() as con:
            report = dict(con.execute(select(r.metric, r.value)).all())
            assert con.execute(select(func.count()).select_from(metadata.tables["games"])).scalar()
    finally:
        engine.dispose()
    assert report["games:kept"] == 2
    assert report["games:dropped_session_invalid"] == 0
    assert report["check:multi_session"] == 0
    assert report["rounds"] == 2
    assert report["rounds:no_winner"] == 0
    assert report["operator:held"] == 2
    assert report["operator:unclear"] == 2  # the fixture has no state at round start
    assert report["integrity:games_checked"] == 2
    assert report["integrity:score_mismatch"] == 2  # 1 round in the feed against 13-5 in the csv
