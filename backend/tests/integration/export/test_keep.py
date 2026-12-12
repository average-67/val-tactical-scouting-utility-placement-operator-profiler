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
    kinds = {"2025": "season", "all": "all", "cup": "event"}
    # the three windows hold the same two maps, and so do the ranges of patch 11.0
    same = ["2025", "all", "cup", "2025~patches-11.0-11.0", "cup~patches-11.0-11.0"]
    same += ["patches-11.0-11.0"]
    windows = [
        {"value": w, "games": 2, "kind": kinds[w], "also": sorted(set(same) - {w})}
        for w in ("2025", "all", "cup")
    ]
    extra = {
        "seasons": [windows[0]],
        "events": [windows[2]],
        "patches": [{"patch": "11.0", "games": 2, "seasons": ["2025"], "events": ["cup"]}],
        "unavailable": [],
    }
    shown = [{"kind": "player", "value": "one", "games": 2}]  # jett and omen: 1 map each
    assert answers.filters(conn, groups) == [
        answers.row(
            "filters",
            {"values": shown, "windows": windows, "meta": None, **extra},
            team="alpha",
            map="lotus",
        ),
        answers.row(
            "filters", {"values": shown, "windows": windows, "meta": None, **extra}, team="alpha"
        ),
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


def _meta_windows(
    tmp_path: Path,
    patches: list[tuple[str, int]],
    event: str = "Cup 2025",
    years: list[int] | None = None,
    sub: set[str] | None = None,
) -> dict[str, int]:
    found = [(patch, i) for patch, n in patches for i in range(n)]
    years = years or [2025] * len(found)
    rows = {
        "game_team": [
            {"game_id": f"{patch}-{i}-{year}", "team_id": "1", "team_name": "T", "map": "lotus"}
            | {"event": event, "started_at": datetime(year, 6, 1, tzinfo=UTC), "patch": patch}
            for (patch, i), year in zip(found, years, strict=True)
        ],
        "loadouts": [
            {"game_id": f"{patch}-{i}-{year}", "team_id": "1", "player_id": "sub", "round": 1}
            for (patch, i), year in zip(found, years, strict=True)
            if f"{patch}-{i}" in (sub or set())
        ],
    }
    engine = build_db.write(tmp_path / "build.duckdb", rows)
    with engine.connect() as c:
        found = [k.window for k in keep.windows(c) if k.kind == "meta"]
    engine.dispose()
    keep.windows.cache_clear()
    return {w: found.count(w) for w in found}


def test_meta_window_takes_the_latest_patches_until_five_maps(tmp_path: Path) -> None:
    found = _meta_windows(tmp_path, [("9.10", 2), ("10.04", 2), ("10.11", 3)])
    assert found == {"patches-10.04-10.11": 5}


def test_meta_window_never_leaves_one_map_of_a_unit(tmp_path: Path) -> None:
    found = _meta_windows(tmp_path, [("10.04", 1), ("10.11", 5)])
    assert found == {"patches-10.04-10.11": 6}


def test_no_meta_window_under_five_maps(tmp_path: Path) -> None:
    assert _meta_windows(tmp_path, [("10.04", 2), ("10.11", 2)]) == {}


# an event without a year that spans two seasons: its units are split by season too (Junie review)
def test_meta_window_never_leaves_one_map_of_a_season_in_an_event(tmp_path: Path) -> None:
    years = [2025, 2025, 2025, 2026, 2026, 2026, 2026]
    found = _meta_windows(tmp_path, [("10.01", 2), ("10.11", 5)], event="Cup", years=years)
    assert found == {"patches-10.01-10.11": 7}


# a player's maps in a unit: kept player rows count them per window too
def test_meta_window_never_leaves_one_map_of_a_player(tmp_path: Path) -> None:
    sub = {"10.04-0", "10.11-0", "10.11-1"}
    found = _meta_windows(tmp_path, [("10.04", 2), ("10.11", 5)], sub=sub)
    assert found == {"patches-10.04-10.11": 7}
