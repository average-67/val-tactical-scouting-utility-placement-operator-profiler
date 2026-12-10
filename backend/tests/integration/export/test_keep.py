# The export's reads of the kept build tables over the fixture league of two Lotus maps in Cup.

from datetime import UTC, datetime
from typing import TYPE_CHECKING

import pytest

from support import build_db
from val_scout.dao.engine import connect
from val_scout.export import answers, counters, keep
from val_scout.services import maps

if TYPE_CHECKING:
    from collections.abc import Iterator
    from pathlib import Path

    from sqlalchemy import Connection


@pytest.fixture
def conn(db2: Path) -> Iterator[Connection]:
    engine = connect(db2, read_only=True)
    with engine.connect() as c:
        yield c
    engine.dispose()
    for read in (keep.windows, keep.team_games, keep.team_rosters, maps.counted_landmarks):
        read.cache_clear()


def test_the_catalog_of_the_kept_teams(conn: Connection) -> None:
    assert counters.teams(conn) == [
        ("alpha", "Alpha", "ALP", "Cup", 2, 1, 2, 1, False),
        ("beta", "Beta", "BET", "Cup", 2, 1, 2, 1, False),
    ]
    assert keep.data_cut(conn) == "Cup"


def test_the_filter_values_count_kept_maps(conn: Connection) -> None:
    groups = {"alpha": [("2025", ["lotus"]), ("all", ["lotus"]), ("cup", ["lotus"])]}
    windows = [{"value": w, "games": 2} for w in ("2025", "all", "cup")]
    shown = [{"kind": "player", "value": "one", "games": 2}]  # jett and omen: 1 map each
    assert answers.filters(conn, groups) == [
        answers.row("filters", {"values": shown, "windows": windows}, team="alpha", map="lotus"),
        answers.row("filters", {"values": shown, "windows": windows}, team="alpha"),
    ]


def test_the_outline_counts_casts_and_kills(conn: Connection) -> None:
    out = maps.outline(conn, "lotus", 8)
    assert out.cells == [(0, 0, 2), (6, 6, 2)]
    assert [(lb.label, lb.x, lb.y, lb.n) for lb in out.labels] == [("defender_spawn", 5.0, 6.0, 2)]


def test_windows_are_all_the_season_and_the_event(tmp_path: Path) -> None:
    at = datetime(2025, 6, 1, tzinfo=UTC)
    events = {"a": "VCT Americas - Stage 1 2025", "b": "VALORANT Masters - Masters Toronto"}
    rows = {
        "game_team": [
            {"game_id": f"{e}{i}", "team_id": "1", "team_name": "T", "map": "lotus", "event": ev}
            | {"started_at": at}
            for e, ev in events.items()
            for i in (1, 2)
        ]
    }
    engine = build_db.write(tmp_path / "build.duckdb", rows)
    with engine.connect() as c:
        found = {(k.game, k.window, k.label) for k in keep.windows(c) if k.game.endswith("1")}
    engine.dispose()
    keep.windows.cache_clear()
    assert found == {
        ("a1", "all", "All games"),
        ("a1", "2025", "2025"),
        ("a1", "vct-americas-stage-1-2025", events["a"]),
        ("b1", "all", "All games"),
        ("b1", "2025", "2025"),
        ("b1", "valorant-masters-masters-toronto", events["b"]),
    }


def test_colliding_event_slugs_get_unique_keys_per_team(tmp_path: Path) -> None:
    at = datetime(2025, 6, 1, tzinfo=UTC)
    events = {"a": "Cup A", "b": "Cup-A", "c": "2025"}
    rows = {
        "game_team": [
            {
                "game_id": f"{e}{i}",
                "team_id": "1",
                "team_name": "T",
                "map": "lotus",
                "event": event,
            }
            | {"started_at": at}
            for e, event in events.items()
            for i in (1, 2)
        ]
    }
    engine = build_db.write(tmp_path / "build.duckdb", rows)
    try:
        with engine.connect() as conn:
            found = keep.windows(conn)
    finally:
        engine.dispose()
        keep.windows.cache_clear()

    event_rows = [row for row in found if row.kind == "event"]
    assert {(row.game, row.window, row.label) for row in event_rows} == {
        ("a1", "cup-a", events["a"]),
        ("a2", "cup-a", events["a"]),
        ("b1", "cup-a-2", events["b"]),
        ("b2", "cup-a-2", events["b"]),
        ("c1", "2025-2", events["c"]),
        ("c2", "2025-2", events["c"]),
    }
    assert len({(row.team, row.game, row.window) for row in found}) == len(found)


# excluded-only maps have no published outline cells
def test_outlines_skip_maps_without_kept_units(
    shared_db3: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(counters, "MIN_CELL", 1)  # the fixture's cells hold 2 positions
    engine = connect(shared_db3, read_only=True)
    with engine.connect() as c:
        cells, _ = counters.outlines(c)
    engine.dispose()
    for read in (keep.windows, maps.counted_landmarks):
        read.cache_clear()
    assert {r[0] for r in cells} == {"lotus"}
