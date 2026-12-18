import os
import re
from pathlib import Path as Folder
from typing import TYPE_CHECKING

from sqlalchemy import func, select

from support.grid import G, write_json
from val_scout.dao.build_schema import metadata
from val_scout.dao.engine import connect
from val_scout.ingest import build
from val_scout.ingest.build import SeriesJob, ingest, series_rows

if TYPE_CHECKING:
    from pathlib import Path

    import pytest

    from val_scout.ingest.rows import SeriesRows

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


def test_a_series_is_read_again_only_when_its_feed_changes(
    grid_dir: Path, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    feed = grid_dir / "val" / "f.zst"
    job = SeriesJob("s1", feed, grid_dir / "val" / "s.zst", frozenset({G}), tmp_path, "code")
    first = series_rows(job)
    reads: list[str] = []
    real = build.read_series

    def counted(series_id: str, path: Path, supplement: Path | None, valid: set[str]) -> SeriesRows:
        reads.append("read")
        return real(series_id, path, supplement, valid)

    monkeypatch.setattr(build, "read_series", counted)
    assert series_rows(job) == first
    assert reads == []
    feed.write_bytes(feed.read_bytes())  # a new write, as a data drop would make
    os.utime(feed, ns=(0, feed.stat().st_mtime_ns + 1))
    assert series_rows(job) == first
    assert reads == ["read"]
    assert series_rows(job._replace(code="other")) == first
    assert reads == ["read", "read"]


def test_the_cache_key_covers_every_module_the_series_reading_imports() -> None:
    here = Folder(build.__file__).parent
    imported = {
        m.group(1) + ".py"
        for name in ("game.py", "rows.py")
        for m in re.finditer(
            r"^from val_scout\.ingest\.(\w+) import", (here / name).read_text(), re.MULTILINE
        )
    }
    assert imported | {"game.py", "rows.py"} <= set(build.READERS)


def write_states(folder: Folder, states: dict[str, dict]) -> None:
    (folder / "state").mkdir(parents=True)
    write_json(folder / "catalog.json.zst", {"series": {}})
    for sid, state in states.items():
        write_json(folder / "state" / f"{sid}.json.zst", {"data": {"seriesState": state}})


def open_access_state(sid: str, game: str) -> dict:
    side = {"attacker": "defender", "defender": "attacker"}

    def team(tid: str, mine: str, score: int, *, won: bool) -> dict:
        return {"id": tid, "name": tid, "side": mine, "score": score, "won": won, "players": []}

    def round_of(number: int) -> dict:
        teams = [
            {"id": "A", "side": "attacker", "won": True},
            {"id": "B", "side": side["attacker"], "won": False},
        ]
        return {"sequenceNumber": number, "finished": True, "teams": teams}

    return {
        "id": sid,
        "valid": True,
        "finished": True,
        "teams": [{"id": "A", "name": "A"}, {"id": "B", "name": "B"}],
        "games": [
            {
                "id": game,
                "sequenceNumber": 1,
                "finished": True,
                "startedAt": "2025-06-01T10:00:00Z",
                "titleVersion": {"name": "11.0"},
                "map": {"name": "lotus"},
                "teams": [team("A", "attacker", 1, won=True), team("B", "defender", 0, won=False)],
                "segments": [round_of(1)],
            }
        ],
        "draftActions": [
            {
                "sequenceNumber": "1",
                "type": "pick",
                "drafter": {"id": "A"},
                "draftable": {"name": "lotus"},
            },
            {
                "sequenceNumber": "2",
                "type": "pick",
                "drafter": {"id": "B"},
                "draftable": {"name": "defender"},
            },
        ],
    }


def test_open_access_is_a_second_source_and_known_series_are_skipped(
    grid_dir: Folder, tmp_path: Folder
) -> None:
    folder = tmp_path / "oa"
    write_states(folder, {"s1": open_access_state("s1", G), "new": open_access_state("new", "n1")})
    db = tmp_path / "build.duckdb"
    report = ingest(grid_dir, db, workers=1, open_access=folder)
    engine = connect(db, read_only=True)
    try:
        with engine.connect() as con:
            games = metadata.tables["games"]
            found = dict(con.execute(select(games.c.game_id, games.c.source)).all())
            assert found == {G: "grid", "n1": "open_access"}
            side = metadata.tables["side_choices"]
            assert con.execute(select(side.c.series_id, side.c.side)).all() == [("new", "defender")]
    finally:
        engine.dispose()
    assert report.counts["open_access:series"] == 1
    assert report.counts["overlap:series"] == 1
    assert report.counts["overlap:maps_found"] == 1
    assert report.counts["rows:games"] == 1


def test_a_missing_open_access_folder_is_skipped(grid_dir: Folder, tmp_path: Folder) -> None:
    report = ingest(grid_dir, tmp_path / "b.duckdb", workers=1, open_access=tmp_path / "none")
    assert "open_access:series" not in report.counts
