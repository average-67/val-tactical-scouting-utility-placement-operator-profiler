from datetime import UTC, datetime
from typing import TYPE_CHECKING

from support import build_db
from support.build_db import TANGO
from val_scout.core.evidence import Evidence
from val_scout.export import answer_rows
from val_scout.schemas.enums import Unit
from val_scout.services import players

if TYPE_CHECKING:
    from pathlib import Path

    import pytest
    from sqlalchemy import Connection


def test_players_count_every_map(league: Connection) -> None:
    out = players.build(league, TANGO, "all")
    assert out is not None
    assert [(p.name, p.played.x, p.played.n) for p in out.players] == [
        ("Ace", 4, 4),
        ("Bee", 3, 4),
        ("Cid", 1, 4),
    ]
    bee = out.players[1]
    assert [(a.agent, a.maps.x, a.maps.n) for a in bee.agents] == [("omen", 2, 3), ("sova", 1, 3)]
    assert all(a.maps.unit == Unit.maps for p in out.players for a in p.agents)


# with a map, agents are ranked by the player's last LAST_MAPS maps on it; the counts stay the
# player's maps on that map
def test_agents_on_a_map_rank_by_the_last_maps_there(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    engine = build_db.write(tmp_path / "build.duckdb")
    monkeypatch.setattr(players, "LAST_MAPS", 1)
    try:
        with engine.connect() as conn:
            lotus = players.build(conn, TANGO, "all", "lotus", pool=Evidence.repeats)
            everywhere = players.build(conn, TANGO, "all")
            untested = players.build(conn, TANGO, "all", "lotus")
    finally:
        engine.dispose()
    assert lotus is not None
    assert everywhere is not None
    bee = next(p for p in lotus.players if p.name == "Bee")
    # Bee's last map was on sova; omen was played twice
    assert [(a.agent, a.maps.x, a.maps.n) for a in bee.agents] == [("sova", 1, 3), ("omen", 2, 3)]
    assert (bee.evidence, bee.test) == (Evidence.repeats, "agent_pool_last20_on_map")
    assert untested is not None
    assert {p.evidence for p in untested.players} == {Evidence.history}  # the marker is the test's
    bee_all = next(p for p in everywhere.players if p.name == "Bee")
    assert (bee_all.evidence, bee_all.test) == (Evidence.history, None)
    assert [a.agent for a in bee_all.agents] == ["omen", "sova"]


def test_players_of_an_event_window(league: Connection) -> None:
    assert players.build(league, TANGO, "cup-2025") == players.build(league, TANGO, "all")
    assert players.build(league, TANGO, "2024") is None


# a player of one map is listed like any other
def test_a_player_of_one_map_per_event_is_listed(tmp_path: Path) -> None:
    rows = {name: [] for name in ("games", "game_team", "loadouts", "rosters")}
    for event, game in (("Cup A 2025", "g1"), ("Cup B 2025", "g2")):
        player_id, name, agent = "p1", "Alice", "jett"
        rows["games"].append({"game_id": game, "started_at": datetime(2025, 1, 1, tzinfo=UTC)})
        rows["game_team"].append(
            {
                "game_id": game,
                "series_id": f"s-{game}",
                "team_id": TANGO,
                "team_name": "Tango",
                "map": "lotus",
                "event": event,
                "started_at": datetime(2025, 1, 1, tzinfo=UTC),
                "won": True,
            }
        )
        rows["loadouts"].append(
            {"game_id": game, "team_id": TANGO, "player_id": player_id, "agent": agent}
        )
        rows["rosters"].append(
            {
                "game_id": game,
                "team_id": TANGO,
                "player_id": player_id,
                "player_name": name,
                "character_name": agent,
            }
        )

    engine = build_db.write(tmp_path / "build.duckdb", rows)
    try:
        with engine.connect() as conn:
            all_players = players.build(conn, TANGO, "all")
            season_players = players.build(conn, TANGO, "2025")
            event_players = players.build(conn, TANGO, "cup-a-2025")
            filters = answer_rows.filters(
                conn,
                {
                    "tango": [
                        ("all", ["lotus"]),
                        ("2025", ["lotus"]),
                        ("cup-a-2025", ["lotus"]),
                        ("cup-b-2025", ["lotus"]),
                    ]
                },
            )
    finally:
        engine.dispose()

    assert all_players is not None
    assert season_players is not None
    assert event_players is not None
    assert [p.name for p in all_players.players] == ["Alice"]
    assert [p.name for p in season_players.players] == ["Alice"]
    assert [p.name for p in event_players.players] == ["Alice"]
    assert any(r["kind"] == "player" for r in filters[0]["payload"]["values"])


# Bee casts a recon bolt twice a map (round 1 at 10 s, round 2 at 10 s) and Tango kills 1 s after
# the first, 5 m from him; Dot casts twice too and Oscar kills 1 s after the first, 1 m from him
def _follow_rows() -> dict:
    rows = build_db.tables()
    for game in ("g1", "g2", "g3"):
        cast = {"game_id": game, "x": 0.0, "y": 0.0, "slot": "ABILITY_1", "ability": "recon-bolt"}
        for team, player, agent, rnd, t in (
            (build_db.TANGO, "p2", "sova", 1, 10.0),
            (build_db.TANGO, "p2", "sova", 2, 10.0),
            (build_db.OSCAR, "p4", "kay/o", 1, 8.0),
            (build_db.OSCAR, "p4", "kay/o", 2, 1.0),
        ):
            rows["casts"].append(
                cast | {"team_id": team, "player_id": player, "agent": agent, "round": rnd, "t": t}
            )
        kill = {"game_id": game, "round": 1, "victim_id": "p9", "vy": 0.0}
        rows["kills"] += [
            kill | {"t": 11.0, "killer_team": build_db.TANGO, "vx": 500.0},
            kill | {"t": 9.0, "killer_team": build_db.OSCAR, "vx": 100.0},
        ]
    return rows


def test_follow_ups_count_the_kills_after_a_cast_beside_the_league(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    engine = build_db.write(tmp_path / "build.duckdb", _follow_rows())
    monkeypatch.setattr(players, "FOLLOW_LEAST", 2)
    try:
        with engine.connect() as conn:
            out = players.build(conn, TANGO, "all")
    finally:
        engine.dispose()
    assert out is not None
    bee = next(p for p in out.players if p.name == "Bee")
    assert [
        (f.ability, f.rate.x, f.rate.n, f.rate.unit, f.league.x, f.league.n, f.shrunk, f.test)
        for f in bee.follow_ups
    ] == [("recon-bolt", 3, 6, Unit.casts, 3, 6, 0.5, "utility_follow_up")]
    assert all(f.evidence == Evidence.history for f in bee.follow_ups)
    assert next(p for p in out.players if p.name == "Ace").follow_ups == []  # no initiator cast


# a Last N window is read against the league of the window `rows.league_window` names
def test_follow_ups_of_a_last_window_read_the_league_of_its_season(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    engine = build_db.write(tmp_path / "build.duckdb", _follow_rows())
    monkeypatch.setattr(players, "FOLLOW_LEAST", 2)
    monkeypatch.setattr(players.rows, "league_window", lambda *_: "2025")
    try:
        with engine.connect() as conn:
            out = players.build(conn, TANGO, "cup-2025")
            season = players.build(conn, TANGO, "2025")
    finally:
        engine.dispose()
    assert out is not None
    assert season is not None
    league = [f.league for p in out.players for f in p.follow_ups]
    assert league
    assert league == [f.league for p in season.players for f in p.follow_ups]


def test_follow_ups_need_the_least_casts(league: Connection) -> None:
    out = players.build(league, TANGO, "all")
    assert out is not None
    assert all(p.follow_ups == [] for p in out.players)
