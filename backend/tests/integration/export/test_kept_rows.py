from datetime import UTC, datetime
from typing import TYPE_CHECKING

import pytest

from support import build_db
from val_scout.dao import run_cache
from val_scout.dao.engine import connect
from val_scout.export import answer_rows, catalog_rows, kept_rows
from val_scout.services import rows as rows_service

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
    run_cache.clear()


def test_the_catalog_of_the_kept_teams(conn: Connection) -> None:
    assert catalog_rows.teams(conn) == [
        ("alpha", "Alpha", "ALP", "Cup", 2, 2, 1, 2025, 2),
        ("beta", "Beta", "BET", "Cup", 2, 2, 1, 2025, 2),
    ]
    assert kept_rows.data_cut(conn) == "Cup"


def test_the_filter_values_count_kept_maps(conn: Connection) -> None:
    groups = {"alpha": [("2025", ["lotus"]), ("all", ["lotus"]), ("cup", ["lotus"])]}
    kinds = {"2025": "season", "all": "all", "cup": "event", "patches-11.0-11.0": "range"}
    # the three windows hold the same two maps, and so do the ranges of patch 11.0
    same = ["2025", "all", "cup", "2025~patches-11.0-11.0", "cup~patches-11.0-11.0"]
    same += ["patches-11.0-11.0"]
    windows = [
        {
            "value": w,
            "played": 2,
            "detail": 2,
            "kind": kinds[w],
            "also": sorted(set(same) - {w}),
            "first": "2025-01-01",
            "last": "2025-03-01",
        }
        # the one patch is served as a window of its own (decisions.md, "Exact windows")
        for w in ("2025", "all", "cup", "patches-11.0-11.0")
    ]
    extra = {
        "seasons": [windows[0]],
        "events": [windows[2]],
        "patches": [{"patch": "11.0", "played": 2, "seasons": ["2025"], "events": ["cup"]}],
        "unavailable": [],
    }
    shown = [
        {"kind": "agent", "value": "jett", "played": 1},
        {"kind": "agent", "value": "omen", "played": 1},
        {"kind": "player", "value": "one", "played": 2},
    ]
    assert answer_rows.filters(conn, groups) == [
        answer_rows.row(
            "filters",
            {"values": shown, "windows": windows, "meta": None, **extra},
            team="alpha",
            map="lotus",
        ),
        answer_rows.row(
            "filters",
            {"values": sorted(shown, key=lambda v: v["kind"]), "windows": windows, "meta": None}
            | extra
            | {"event_names": {"cup": "Cup"}},
            team="alpha",
        ),
    ]


def test_a_team_lists_its_latest_season_beside_all_its_maps(tmp_path: Path) -> None:
    cups = {"a1": "Cup 2025", "a2": "Cup 2025", "b1": "Cup 2026"}
    rows = {
        "game_team": [
            {"game_id": g, "series_id": g, "team_id": "1", "team_name": "T", "map": "lotus"}
            | {"event": event, "started_at": datetime(2025, 6, 1, tzinfo=UTC)}
            for g, event in cups.items()
        ],
        "series_team": [
            {"series_id": g, "team_id": "1", "event": event, "won": True}
            for g, event in cups.items()
        ],
    }
    engine = build_db.write(tmp_path / "build.duckdb", rows)
    with engine.connect() as c:
        ((*_, maps, _, _, season, season_maps),) = catalog_rows.teams(c)
    engine.dispose()
    run_cache.clear()
    assert (maps, season, season_maps) == (3, 2026, 1)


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
        found = {(k.game, k.window, k.label) for k in kept_rows.windows(c) if k.game.endswith("1")}
    engine.dispose()
    run_cache.clear()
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
            found = kept_rows.windows(conn)
    finally:
        engine.dispose()
        run_cache.clear()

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
        found = [k.window for k in kept_rows.windows(c) if k.kind == "meta"]
    engine.dispose()
    run_cache.clear()
    return {w: found.count(w) for w in found}


def test_meta_window_takes_the_latest_patches_until_five_maps(tmp_path: Path) -> None:
    found = _meta_windows(tmp_path, [("9.10", 2), ("10.04", 2), ("10.11", 3)])
    assert found == {"patches-10.04-10.11": 5}


def test_meta_window_never_leaves_one_map_of_a_unit(tmp_path: Path) -> None:
    found = _meta_windows(tmp_path, [("10.04", 1), ("10.11", 5)])
    assert found == {"patches-10.04-10.11": 6}


def test_no_meta_window_under_five_maps(tmp_path: Path) -> None:
    assert _meta_windows(tmp_path, [("10.04", 2), ("10.11", 2)]) == {}


# an event without a year that spans two seasons: its units are split by season too
def test_meta_window_never_leaves_one_map_of_a_season_in_an_event(tmp_path: Path) -> None:
    years = [2025, 2025, 2025, 2026, 2026, 2026, 2026]
    found = _meta_windows(tmp_path, [("10.01", 2), ("10.11", 5)], event="Cup", years=years)
    assert found == {"patches-10.01-10.11": 7}


def test_meta_window_never_leaves_one_map_of_a_player(tmp_path: Path) -> None:
    sub = {"10.04-0", "10.11-0", "10.11-1"}
    found = _meta_windows(tmp_path, [("10.04", 2), ("10.11", 5)], sub=sub)
    assert found == {"patches-10.04-10.11": 7}


def test_the_pages_are_the_page_event_teams_and_everyone_who_played_cloud9(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    rows = build_db.tables()
    played = [
        ("x", "X", "y", "VCT EMEA - Stage 1 2025"),
        ("y", "Y", "x", "VCT EMEA - Stage 1 2025"),
        ("w", "Cloud9", "z", "Challengers NA - Split 1 2025"),
        ("z", "Z", "w", "Challengers NA - Split 1 2025"),
        ("v", "V", "u", "Challengers NA - Split 1 2025"),
        ("u", "U", "v", "Challengers NA - Split 1 2025"),
    ]
    for team, name, opponent, event in played:
        rows["game_team"].append(
            {"game_id": f"e-{team}", "series_id": "e", "map": "lotus", "event": event}
            | {"team_id": team, "team_name": name, "opp_id": opponent, "source": "grid"}
        )
    engine = build_db.write(tmp_path / "build.duckdb", rows)
    monkeypatch.setattr(rows_service, "PAGES", ("VCT EMEA",))
    with engine.connect() as db:
        assert rows_service.page_team_ids(db) == {"x", "y", "w", "z"}
        monkeypatch.setattr(rows_service, "PAGES", ("starter",))
        run_cache.clear()
        starter = rows_service.page_team_ids(db)
        assert starter
        assert starter >= {"x", "y", "w", "z", "v", "u"}
    run_cache.clear()
    engine.dispose()
