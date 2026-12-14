# The leak scan over a seeded app database: each rule catches its leak.

from collections import Counter
from datetime import UTC, datetime
from typing import TYPE_CHECKING

import pytest
from sqlalchemy import insert, text

from support import build_db
from support.build_db import TANGO
from val_scout.dao.app_schema import (
    answers,
    catalog_teams,
    catalog_windows,
    metadata,
)
from val_scout.dao.build_store import write
from val_scout.dao.engine import connect
from val_scout.export.leak.payload import NOTHING, Known
from val_scout.export.leak.scan import scan
from val_scout.export.privacy.kept import KeptUnits

if TYPE_CHECKING:
    from collections.abc import Iterator
    from pathlib import Path

    from sqlalchemy import Engine


@pytest.fixture
def tmp_app_db(tmp_path: Path) -> Iterator[Engine]:
    path = tmp_path / "app.duckdb"
    write({}, path, metadata)
    app = connect(path, read_only=False)
    yield app
    app.dispose()


def insert_answer(app: Engine, payload: object) -> None:
    with app.begin() as db:
        db.execute(insert(answers).values(feature="habits", team="alpha", payload=payload))


def rules(app: Engine) -> list[str]:
    return [f.rule for f in scan(app)]


def test_scan_of_an_empty_db_is_clean(tmp_app_db: Engine) -> None:
    assert scan(tmp_app_db) == []


def test_catalog_window_counts_match_the_kept_units(tmp_app_db: Engine) -> None:
    known = Known(set(), frozenset(), KeptUnits({"all"}, {("alpha", "lotus", "all"): 2}, {}))
    with tmp_app_db.begin() as db:
        db.execute(insert(catalog_windows).values(team="alpha", window="all", games=3))

    assert [(f.table, f.where, f.rule) for f in scan(tmp_app_db, known)] == [
        ("catalog_windows", "games", "catalog_counts")
    ]


def test_catalog_team_counts_and_hidden_series_match_the_kept_units(
    tmp_app_db: Engine, tmp_path: Path
) -> None:
    build = build_db.write(tmp_path / "build.duckdb")
    try:
        known = Known.of(build)
    finally:
        build.dispose()
    assert known.kept is not None
    window_counts: Counter[tuple[str, str]] = Counter()
    for (team, _, window), games in known.kept.games.items():
        window_counts[team, window] += games
    with tmp_app_db.begin() as db:
        db.execute(
            insert(catalog_windows),
            [
                {"team": team, "window": window, "games": games}
                for (team, window), games in window_counts.items()
            ],
        )
        db.execute(
            insert(catalog_teams).values(
                team="tango",
                name="Tango",
                tag="T",
                league="americas",
                maps=3,
                wins=2,
                series=0,
                series_won=0,
                series_hidden=True,
            )
        )

    catalog_findings = [
        (f.table, f.where, f.rule) for f in scan(tmp_app_db, known) if f.table == "catalog_teams"
    ]
    assert catalog_findings == [
        ("catalog_teams", "counts", "catalog_counts"),
        ("catalog_teams", "series_hidden", "catalog_hidden"),
    ]


def test_findings_never_echo_rejected_identifiers_in_their_locations(tmp_app_db: Engine) -> None:
    identifier = "2843071"
    habit = {
        "habits": [
            {
                "key": "pistol",
                "side": "attacker",
                "rate": {"x": 1, "n": 3, "unit": "rounds"},
                "league": {"x": 1, "n": 3, "unit": "rounds"},
                "seen": {"x": 3, "n": 3, "unit": "maps"},
            }
        ]
    }
    with tmp_app_db.begin() as db:
        db.execute(insert(catalog_windows).values(team=identifier, window="all", games=1))
        db.execute(
            insert(answers),
            [
                {
                    "feature": "filters",
                    "team": identifier,
                    "window": "all",
                    "opponent": "",
                    "map": "",
                    "payload": {
                        "values": [{"kind": "player", "value": "Alice", "played": 2}],
                        "windows": [],
                    },
                },
                {
                    "feature": "habits",
                    "team": identifier,
                    "window": "all",
                    "opponent": "",
                    "map": "",
                    "payload": habit,
                },
                {
                    "feature": "habits",
                    "team": identifier,
                    "window": "all",
                    "opponent": "",
                    "map": "lotus",
                    "payload": {
                        "habits": [
                            {
                                **habit["habits"][0],
                                "rate": {"x": 1, "n": 2, "unit": "rounds"},
                                "league": {"x": 1, "n": 2, "unit": "rounds"},
                                "seen": {"x": 2, "n": 2, "unit": "maps"},
                            }
                        ]
                    },
                },
            ],
        )

    found = scan(tmp_app_db)

    assert all(identifier not in finding.where for finding in found)
    assert ("catalog_windows", "windows", "one_game_group") in {
        (f.table, f.where, f.rule) for f in found
    }
    assert ("answers", "filters", "difference") in {(f.table, f.where, f.rule) for f in found}
    assert any(
        f.table == "answers" and f.where.startswith("habits/") and f.rule == "one_game_remainder"
        for f in found
    )


def test_window_remainders_use_build_event_membership(tmp_app_db: Engine, tmp_path: Path) -> None:
    rows = {name: [] for name in ("games", "game_team")}
    for event, games in (("Spring Split", ("g1", "g2")), ("Summer Split", ("g3",))):
        for game in games:
            started = datetime(2025, 1, 1, tzinfo=UTC)
            rows["games"].append({"game_id": game, "started_at": started})
            rows["game_team"].append(
                {
                    "game_id": game,
                    "series_id": f"s-{game}",
                    "team_id": TANGO,
                    "team_name": "Tango",
                    "map": "lotus",
                    "event": event,
                    "started_at": started,
                    "won": True,
                }
            )
    build = build_db.write(tmp_path / "build.duckdb", rows)
    try:
        known = Known.of(build)
    finally:
        build.dispose()
    with tmp_app_db.begin() as db:
        db.execute(
            insert(catalog_windows),
            [
                {"team": "tango", "window": "all", "games": 3},
                {"team": "tango", "window": "2025", "games": 3},
                {"team": "tango", "window": "spring-split", "games": 2},
            ],
        )

    assert any(
        finding.table == "catalog_windows"
        and finding.rule == "one_game_remainder"
        and finding.where == "windows/2025"
        for finding in scan(tmp_app_db, known)
    )


def test_scan_catches_one_game_group(tmp_app_db: Engine) -> None:
    insert_answer(tmp_app_db, {"rate": {"x": 1, "n": 1, "unit": "maps"}})
    assert rules(tmp_app_db) == ["one_game_group"]


def test_scan_catches_thin_cell(tmp_app_db: Engine) -> None:
    columns = ["cell", "a", "b", "c", "d", "count"]
    insert_answer(tmp_app_db, {"grid": 20, "columns": columns, "rows": [[17, 0, 0, 0, 0, 3]]})
    assert rules(tmp_app_db) == ["thin_cell"]


def test_scan_catches_grid_id(tmp_app_db: Engine) -> None:
    insert_answer(tmp_app_db, {"note": "2843071"})
    assert rules(tmp_app_db) == ["grid_id"]


def test_scan_catches_forbidden_column(tmp_app_db: Engine) -> None:
    insert_answer(tmp_app_db, {"game_id": "abc"})
    assert rules(tmp_app_db) == ["forbidden_column"]


def test_scan_reads_a_table_outside_the_schema(tmp_app_db: Engine) -> None:
    with tmp_app_db.begin() as db:
        db.execute(text("CREATE TABLE extra (team_id VARCHAR, note VARCHAR)"))
        db.execute(text("INSERT INTO extra VALUES ('x', '2843071')"))
    assert sorted(rules(tmp_app_db)) == ["forbidden_column", "grid_id"]


def test_scan_catches_a_single_series_veto_order(tmp_app_db: Engine) -> None:
    steps = [{"action": "ban", "map": "bind", "by": "team"}]
    with tmp_app_db.begin() as db:
        body = {"maps": [], "after": [], "recent": [{"steps": steps}]}
        db.execute(insert(answers).values(feature="veto", team="alpha", payload=body))
    assert rules(tmp_app_db) == ["veto_sequence"]


def test_scan_catches_a_usual_entry_of_one_series(tmp_app_db: Engine) -> None:
    step = {"action": "ban", "map": "bind", "rate": {"x": 1, "n": 4, "unit": "series"}}
    body = {"maps": [], "after": [], "usual": [step], "thin": False}
    with tmp_app_db.begin() as db:
        db.execute(insert(answers).values(feature="veto", team="alpha", payload=body))
    assert rules(tmp_app_db) == ["veto_sequence"]


def test_scan_catches_a_spot_under_two_maps(tmp_app_db: Engine) -> None:
    rate = {"x": 3, "n": 9, "unit": "rounds"}
    spot = {"cell": 7, "rounds": rate, "maps": {"x": 1, "n": 4, "unit": "maps"}}
    with tmp_app_db.begin() as db:
        body = {"grid": 20, "spots": [spot], "abilities": []}
        db.execute(insert(answers).values(feature="spots", team="alpha", map="lotus", payload=body))
    assert rules(tmp_app_db) == ["one_game_group"]


def counter(n: int, near: int) -> dict[str, object]:
    hit = {"x": 3, "n": n, "unit": "rounds"}
    found = [{"ability": "flash", "count": {"x": near, "n": 40, "unit": "casts"}}]
    return {"map": "lotus", "spot_cell": 7, "ability": "smoke", "clear_with": found, "hit": hit}


@pytest.mark.parametrize(
    ("feature", "body", "found"),
    [
        ("matchup", counter(12, 9), []),
        ("matchup", counter(5, 9), ["thin_counter"]),
        ("matchup", counter(12, 3), ["thin_near"]),
        ("counters", counter(5, 9), ["thin_counter"]),
    ],
)
def test_scan_catches_a_thin_counter_or_near_count(
    tmp_app_db: Engine, feature: str, body: dict, found: list[str]
) -> None:
    with tmp_app_db.begin() as db:
        values = {"feature": feature, "team": "alpha", "opponent": "beta"}
        db.execute(insert(answers).values(**values, payload={"counters": [body]}))
    assert rules(tmp_app_db) == found


def site_cell(x: int, n: int = 40, *, key: str = "cells") -> dict[str, object]:
    cell = {
        "by_s": 20,
        "area": "East site",
        "rounds": {"x": x, "n": n, "unit": "rounds"},
        "hits": [{"site": "East site", "rate": {"x": x, "n": n, "unit": "rounds"}}],
    }
    return {"cells": [], "league": []} | {key: [cell]}


# a cell of one round publishes its plant site: the floor is 8 rounds, team and league
@pytest.mark.parametrize(
    ("body", "found"),
    [
        (site_cell(1), ["thin_cell"]),
        (site_cell(7, key="league"), ["thin_cell"]),
        (site_cell(8), []),
    ],
)
def test_scan_catches_a_site_read_cell_under_the_floor(
    tmp_app_db: Engine, body: dict, found: list[str]
) -> None:
    with tmp_app_db.begin() as db:
        values = {"feature": "site_read", "team": "alpha", "map": "lotus"}
        db.execute(insert(answers).values(**values, payload=body))
    assert rules(tmp_app_db) == found


M = {"x": 2, "n": 2, "unit": "maps"}
SPOT_OK = {"spots": [{"players": ["known"], "maps": M}], "abilities": []}
SPOT_SUB = {"spots": [{"players": ["sub"], "maps": M}], "abilities": []}


@pytest.mark.parametrize(
    ("feature", "body", "found"),
    [
        ("operator", {"main_holder": "known"}, []),
        ("operator", {"main_holder": "sub"}, ["one_game_player"]),
        ("operator_odin", {"main_holder": "sub"}, ["one_game_player"]),
        (
            "spots",
            {"spots": [{"players": ["known"], "maps": M}], "abilities": [{"top_player": None}]},
            [],
        ),
        (
            "spots",
            SPOT_SUB,
            ["one_game_player"],
        ),
        ("spots", {"spots": [], "abilities": [{"top_player": "sub"}]}, ["one_game_player"]),
        (
            "spots",
            {"spots": [{"players": [], "owner": "sub", "maps": M}], "abilities": []},
            ["one_game_player"],
        ),
    ],
)
def test_scan_catches_a_handle_under_the_player_floor(
    tmp_app_db: Engine, feature: str, body: dict, found: list[str]
) -> None:
    known = Known(set(), frozenset(), KeptUnits({"all"}, {}, {("alpha", "", "all", "known"): 2}))
    with tmp_app_db.begin() as db:
        db.execute(
            insert(answers).values(feature=feature, team="alpha", window="all", payload=body)
        )
    assert [f.rule for f in scan(tmp_app_db, known)] == found


def test_scan_catches_a_veto_decider_that_leaves_one_series(tmp_app_db: Engine) -> None:
    def vmap(name: str, decider: int) -> dict:
        def rs(x: int) -> dict:
            return {"x": x, "n": 5, "unit": "series", "hidden": False}

        return {
            "map": name,
            "bans": rs(0),
            "picks": rs(0),
            "first_bans": rs(0),
            "decider": rs(decider),
        }

    body = {"maps": [vmap("bind", 2), vmap("lotus", 2)], "after": [], "usual": [], "thin": True}
    with tmp_app_db.begin() as db:
        db.execute(insert(answers).values(feature="veto", team="alpha", payload=body))
    assert "one_game_remainder" in rules(tmp_app_db)


def test_a_cell_shown_for_a_season_and_one_event_but_not_the_other_is_found(
    tmp_app_db: Engine,
) -> None:
    def players(n: int) -> dict:
        found = [
            {
                "name": "cid",
                "maps": {"x": n, "n": 5, "unit": "maps", "hidden": False},
                "agents": [],
            }
        ]
        return {"players": found if n else []}

    kept = KeptUnits(
        {"2025", "a", "b"},
        {},
        {},
        window_kinds={
            ("alpha", "2025"): "season",
            ("alpha", "a"): "event",
            ("alpha", "b"): "event",
        },
        season_events={("alpha", "2025"): {"a", "b"}},
    )
    with tmp_app_db.begin() as db:
        db.execute(
            insert(answers),
            [
                {"feature": "players", "team": "alpha", "window": w, "payload": players(n)}
                for w, n in (("2025", 3), ("a", 2), ("b", 0))
            ],
        )
    found = scan(tmp_app_db, Known(set(), frozenset({"cid"}), kept))
    assert [f.rule for f in found if f.rule == "one_game_remainder"] == ["one_game_remainder"]


HIDDEN = {"x": 0, "n": 0, "unit": "maps", "hidden": True}


def test_a_hidden_player_cell_and_a_hidden_usual_veto_are_not_leaks(tmp_app_db: Engine) -> None:
    kept = KeptUnits({"2025"}, {}, {("alpha", "", "2025", "cid"): 3})
    player = {"name": "cid", "maps": HIDDEN, "agents": []}
    usual = {"action": "ban", "map": "bind", "rate": HIDDEN}
    with tmp_app_db.begin() as db:
        db.execute(
            insert(answers),
            [
                {
                    "feature": "players",
                    "team": "alpha",
                    "window": "2025",
                    "payload": {"players": [player]},
                },
                {
                    "feature": "veto",
                    "team": "alpha",
                    "window": "2025",
                    "payload": {"maps": [], "after": [], "usual": [usual], "thin": False},
                },
            ],
        )
    found = scan(tmp_app_db, Known(set(), frozenset({"cid"}), kept))
    assert [f.rule for f in found if f.rule in {"one_game_player", "veto_sequence"}] == []


def test_a_filter_map_cannot_leave_one_map_across_nested_windows(tmp_app_db: Engine) -> None:
    kept = KeptUnits(
        {"all", "last-5"},
        {},
        {},
        window_kinds={("alpha", "all"): "all", ("alpha", "last-5"): "last"},
        members={
            ("alpha", "all"): frozenset({"g1", "g2", "g3", "g4", "g5"}),
            ("alpha", "last-5"): frozenset({"g2", "g3", "g4", "g5"}),
        },
    )
    body = {
        "values": [],
        "windows": [
            {"value": "all", "played": 5, "kind": "all", "also": []},
            {"value": "last-5", "played": 4, "kind": "last", "also": []},
        ],
    }
    with tmp_app_db.begin() as db:
        db.execute(
            insert(answers).values(feature="filters", team="alpha", map="lotus", payload=body)
        )

    found = scan(tmp_app_db, Known(set(), frozenset(), kept))

    assert any(f.table == "answers" and f.rule == "one_game_remainder" for f in found)


def test_site_read_league_cells_are_checked_across_windows_with_the_same_population(
    tmp_app_db: Engine,
) -> None:
    def body(rounds: int) -> dict:
        return {
            "cells": [],
            "league": [
                {
                    "by_s": 20,
                    "area": "east",
                    "rounds": {
                        "x": rounds,
                        "n": rounds,
                        "unit": "rounds",
                        "hidden": False,
                    },
                    "hits": [],
                }
            ],
        }

    kept = KeptUnits(
        {"2025", "last-5"},
        {},
        {},
        window_kinds={("alpha", "2025"): "season", ("alpha", "last-5"): "last"},
        league_windows={("alpha", "2025"): "2025", ("alpha", "last-5"): "2025"},
    )
    with tmp_app_db.begin() as db:
        db.execute(
            insert(answers),
            [
                {
                    "feature": "site_read",
                    "team": "alpha",
                    "window": window,
                    "payload": body(rounds),
                }
                for window, rounds in (("2025", 10), ("last-5", 9))
            ],
        )

    found = scan(tmp_app_db, Known(set(), frozenset(), kept))

    assert any(f.table == "answers" and f.rule == "one_game_remainder" for f in found)


def test_the_shares_of_a_scan_find_what_one_scan_finds(tmp_app_db: Engine) -> None:
    one_game = {"x": 1, "n": 1, "unit": "map"}
    with tmp_app_db.begin() as db:
        for team in ("alpha", "bravo", "charlie", "delta", "echo"):
            db.execute(
                insert(answers).values(feature="habits", team=team, payload={"rate": one_game})
            )
        db.execute(insert(catalog_windows).values(team="alpha", window="2025-01-01", games=1))

    whole = Counter(scan(tmp_app_db))
    shares = Counter(f for k in range(3) for f in scan(tmp_app_db, NOTHING, (k, 3)))

    assert whole == shares
    assert {f.table for f in whole} == {"answers", "catalog_windows"}
