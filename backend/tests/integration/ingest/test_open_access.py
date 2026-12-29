from typing import TYPE_CHECKING

from sqlalchemy import select

from support.export_run import run_export
from support.grid import G, write_json
from val_scout.dao import app_schema
from val_scout.dao.build_schema import metadata
from val_scout.dao.engine import connect
from val_scout.ingest.build import ingest

if TYPE_CHECKING:
    from pathlib import Path as Folder

    import pytest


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


def test_open_access_is_a_second_source(grid_dir: Folder, tmp_path: Folder) -> None:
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
    assert report.counts["open_access:series_added"] == 1
    assert report.counts["open_access:series_in_starter_data"] == 1
    assert report.counts["overlap:series"] == 1
    assert report.counts["overlap:maps_found"] == 1
    assert report.counts["rows:games"] == 1


def test_only_series_of_a_starter_team_are_added(grid_dir: Folder, tmp_path: Folder) -> None:
    other = open_access_state("other", "n2")
    for game in other["games"]:
        for t in (*game["teams"], *(t for r in game["segments"] for t in r["teams"])):
            t["id"] = t["name"] = f"new {t['id']}"
    folder = tmp_path / "oa"
    write_states(folder, {"new": open_access_state("new", "n1"), "other": other})
    report = ingest(grid_dir, tmp_path / "build.duckdb", workers=1, open_access=folder)
    assert report.counts["open_access:series_added"] == 1


def test_a_team_with_a_listed_sixth_player_keeps_its_comp(
    grid_dir: Folder, tmp_path: Folder
) -> None:
    folder, state = tmp_path / "oa", open_access_state("new", "n1")
    five = ("astra", "jett", "omen", "sova", "viper")
    state["games"][0]["teams"][0]["players"] = [
        *({"id": f"x{i}", "name": f"X{i}", "character": {"name": a}} for i, a in enumerate(five)),
        {"id": "x9", "name": "X9", "character": None, "participationStatus": "inactive"},
    ]
    write_states(folder, {"new": state})
    db = tmp_path / "build.duckdb"
    ingest(grid_dir, db, workers=1, open_access=folder)
    engine = connect(db, read_only=True)
    comps = metadata.tables["comps"].c
    try:
        with engine.connect() as con:
            found = con.execute(select(comps.team_id, comps.comp).where(comps.game_id == "n1"))
            assert found.all() == [("A", " ".join(five))]
    finally:
        engine.dispose()


def test_a_missing_folder_is_skipped_with_a_log_line(
    grid_dir: Folder, tmp_path: Folder, caplog: pytest.LogCaptureFixture
) -> None:
    caplog.set_level("INFO", logger="val_scout")
    report = ingest(grid_dir, tmp_path / "b.duckdb", workers=1, open_access=tmp_path / "none")
    assert "open_access:series_added" not in report.counts
    assert "open access folder not found" in caplog.text


def test_a_series_already_in_grid_is_skipped_with_a_log_line(
    grid_dir: Folder, tmp_path: Folder, caplog: pytest.LogCaptureFixture
) -> None:
    folder = tmp_path / "oa"
    write_states(folder, {"s1": open_access_state("s1", G)})
    caplog.set_level("INFO", logger="val_scout")
    ingest(grid_dir, tmp_path / "b.duckdb", workers=1, open_access=folder)
    assert "open access: 1 series already in grid skipped" in caplog.text


def test_export_ignores_open_access_by_default(grid_dir: Folder, tmp_path: Folder) -> None:
    folder = tmp_path / "oa"
    write_states(folder, {"s1": open_access_state("s1", G), "new": open_access_state("new", "n1")})
    answers = {}
    for name, found in (("plain", None), ("both", folder)):
        out = tmp_path / name / "build.duckdb"
        ingest(grid_dir, out, workers=1, open_access=found)
        engine = connect(out, read_only=True)
        try:
            manifest = run_export(engine, tmp_path / name / "app.duckdb")
        finally:
            engine.dispose()
        assert manifest.findings == 0
        app = connect(tmp_path / name / "app.duckdb", read_only=True)
        try:
            with app.connect() as db:
                answers[name] = db.execute(
                    select(app_schema.answers).order_by(*app_schema.answers.primary_key.columns)
                ).all()
        finally:
            app.dispose()
    assert answers["plain"]
    assert answers["plain"] == answers["both"]
