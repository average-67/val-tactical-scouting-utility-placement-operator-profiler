from typing import TYPE_CHECKING

import pytest
from sqlalchemy import Column, MetaData, String, Table, insert

from support import build_db
from val_scout.dao.build_reads import rounds as round_reads
from val_scout.dao.build_reads.sources import detail, only
from val_scout.dao.build_schema import game_team, games, rosters, team_round
from val_scout.schemas.enums import Weapon

if TYPE_CHECKING:
    from collections.abc import Iterator
    from pathlib import Path

    from sqlalchemy import Connection

BOTH = ("grid", "open_access")
OA = {"source": "open_access", "game_id": "oa1", "series_id": "oa", "map": "lotus"}


# the made-up league plus one Open Access map of Tango and Oscar: four rounds each, results only
# (no buy, no Operator count), as the second source records them
@pytest.fixture
def two_sources(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> Iterator[tuple[Connection, Table]]:
    rows = build_db.tables()
    rows["games"].append(OA | {"event": build_db.EVENT})
    for team in (build_db.TANGO, build_db.OSCAR):
        rows["game_team"].append(OA | {"team_id": team, "event": build_db.EVENT})
        rows["team_round"] += [
            OA | {"team_id": team, "round": r, "side": "attacker", "won": True}
            for r in (1, 2, 3, 4)
        ]
    for player, agent in (("ace", "jett"), ("bee", "UNKNOWN")):
        rows["rosters"].append(
            OA | {"team_id": build_db.TANGO, "player_id": player, "character_name": agent}
        )
    engine = build_db.write(tmp_path / "build.duckdb", rows)
    # the reads as `VAL_SCOUT_SOURCES=grid,open_access` sets them
    monkeypatch.setattr(round_reads, "team_round", only(team_round, BOTH, since=None))
    monkeypatch.setattr(round_reads, "detail_team_round", detail(team_round, BOTH, since=None))
    monkeypatch.setattr(round_reads, "detail_games", detail(games, BOTH, since=None))
    monkeypatch.setattr(round_reads, "game_team", only(game_team, BOTH, since=None))
    monkeypatch.setattr(round_reads, "rosters", only(rosters, BOTH, since=None))
    kept = Table(
        "kept",
        MetaData(),
        Column("team_id", String),
        Column("window", String),
        Column("map", String),
        Column("game_id", String),
    )
    with engine.begin() as db:
        kept.create(db)
        db.execute(
            insert(kept),
            [
                {"team_id": build_db.TANGO, "window": "all", "map": "lotus", "game_id": g}
                for g in ("g1", "g2", "g3", "oa1")
            ],
        )
    with engine.connect() as conn:
        yield conn, kept
    engine.dispose()


def test_detail_reads_skip_result_only_games(two_sources: tuple[Connection, Table]) -> None:
    conn, kept = two_sources
    maps = {(team, m): n for team, _, m, n in round_reads.map_counts(conn, kept)}
    assert maps == {(build_db.TANGO, "lotus"): 3}
    # 3 detail maps of 4 rounds: the 4 result-only rounds are in neither side of the share
    held = sum(r[5] for r in round_reads.held_rounds(conn, kept, Weapon.operator))
    assert held == 12


def test_record_reads_keep_result_only_games(two_sources: tuple[Connection, Table]) -> None:
    conn, kept = two_sources
    (row,) = round_reads.round_records(conn, kept)
    assert row[-1] == 16


# the line-up says who played on which agent; an agent nobody recorded stays open
def test_players_of_result_only_games_come_from_the_line_up(
    two_sources: tuple[Connection, Table],
) -> None:
    conn, kept = two_sources
    rows = round_reads.player_maps(conn, kept, build_db.TANGO)
    found = {(r.player_id, r.game_id): r.agent for r in rows}
    assert {k: v for k, v in found.items() if k[1] == "oa1"} == {
        ("ace", "oa1"): "jett",
        ("bee", "oa1"): None,
    }
    assert {game for _, game in found} == {"g1", "g2", "g3", "oa1"}
