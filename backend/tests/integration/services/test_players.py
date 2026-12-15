from datetime import UTC, datetime
from typing import TYPE_CHECKING

from support import build_db
from support.build_db import TANGO
from val_scout.export import answer_rows
from val_scout.schemas.enums import Unit
from val_scout.services import players

if TYPE_CHECKING:
    from pathlib import Path

    from sqlalchemy import Connection


def test_players_count_every_map(league: Connection) -> None:
    out = players.build(league, TANGO, "all")
    assert out is not None
    assert [(p.name, p.maps.x, p.maps.n) for p in out.players] == [
        ("Ace", 4, 4),
        ("Bee", 3, 4),
        ("Cid", 1, 4),
    ]
    bee = out.players[1]
    assert [(a.agent, a.maps.x, a.maps.n) for a in bee.agents] == [("omen", 2, 3), ("sova", 1, 3)]
    assert all(a.maps.unit == Unit.maps for p in out.players for a in p.agents)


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
