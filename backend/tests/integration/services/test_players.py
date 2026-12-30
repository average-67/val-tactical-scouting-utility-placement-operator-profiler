from datetime import UTC, datetime
from typing import TYPE_CHECKING

from support import build_db
from support.build_db import TANGO
from val_scout.export import answer_rows
from val_scout.schemas.enums import BuyKind
from val_scout.services import players

if TYPE_CHECKING:
    from pathlib import Path

    import pytest
    from sqlalchemy import Connection

    from val_scout.schemas.players import UtilityUse


def test_players_count_every_map(league: Connection) -> None:
    out = players.build(league, TANGO, "all")
    assert out is not None
    assert [(p.name, p.played.count, p.played.total) for p in out.players] == [
        ("Ace", 4, 4),
        ("Bee", 3, 4),
        ("Cid", 1, 4),
    ]
    bee = out.players[1]
    assert [(a.agent, a.games.count, a.games.total) for a in bee.agents] == [
        ("omen", 2, 3),
        ("sova", 1, 3),
    ]


# Ace makes the first kill of round 3 on every map (16 rounds); Dot and Oscar's Bee make the others
def test_players_count_their_rounds_and_first_kills(league: Connection) -> None:
    out = players.build(league, TANGO, "all")
    assert out is not None
    assert [(p.name, p.rounds, p.opening.count, p.opening.total) for p in out.players] == [
        ("Ace", 16, 4, 16),
        ("Bee", 12, 0, 12),
        ("Cid", 4, 0, 4),
    ]
    ascent = players.build(league, TANGO, "all", "ascent")
    assert ascent is not None
    assert [(p.name, p.rounds, p.opening.count) for p in ascent.players] == [("Ace", 4, 1)]


# the fight figures count the same rounds and first kills as the pool figures
def test_fights_agree_with_rounds_and_first_kills(league: Connection) -> None:
    out = players.build(league, TANGO, "all")
    assert out is not None
    for p in out.players:
        assert p.fights is not None
        assert (p.fights.rounds, p.fights.first_kills.count) == (p.rounds, p.opening.count)
        assert sum(s.fights.rounds for s in p.sides) == p.rounds
        assert sum(m.won.total for m in p.maps) == p.played.count


def test_a_half_buy_counts_the_primary_else_the_sidearm(tmp_path: Path) -> None:
    tables = build_db.tables()
    half_buy = next(r for r, (_, buy, *_) in build_db.ROUNDS.items() if buy == "half")
    items = {build_db.ACE[0]: "melee,classic,spectre", build_db.BEE[0]: "melee,sheriff"}
    for row in tables["loadouts"]:
        if row["round"] == half_buy:
            row["items"] = items.get(row["player_id"])
    engine = build_db.write(tmp_path / "build.duckdb", tables)
    try:
        with engine.connect() as conn:
            out = players.build(conn, TANGO, "all")
    finally:
        engine.dispose()
    assert out is not None
    assert [(g.buy, g.weapon, g.held.count, g.held.total, g.won.count) for g in out.gun_wins] == [
        (BuyKind.half, "spectre", 4, 7, 4),
        (BuyKind.half, "sheriff", 3, 7, 3),
    ]


def test_utility_used_and_left_is_counted_by_kind(tmp_path: Path) -> None:
    tables = build_db.tables()
    ace, bee = build_db.ACE[0], build_db.BEE[0]
    left = {ace: "cloudburst:1,blade-storm:1", bee: "dark-cover:2,headhunter:5,stars:3"}
    for row in tables["loadouts"]:
        row["unused"] = left.get(row["player_id"])
        row["ult"] = (row["game_id"], row["round"], row["player_id"]) == ("g1", 2, ace)

    def cast(player: str, ability: str, *rounds: int, slot: str = "ABILITY_1") -> None:
        tables["casts"] += [
            {"game_id": "g1", "round": r, "t": -5.0, "team_id": TANGO, "player_id": player}
            | {"ability": ability, "slot": slot}
            for r in rounds
        ]

    undecided = 9
    cast(ace, "cloudburst", 1, 1, undecided)
    cast(ace, "tailwind", 1, 2, 3)
    cast(ace, "blade-storm", 2, slot="ULTIMATE")
    cast(bee, "dark-cover", 4)
    engine = build_db.write(tmp_path / "build.duckdb", tables)
    try:
        with engine.connect() as conn:
            out = players.build(conn, TANGO, "all")
            ascent = players.build(conn, TANGO, "all", "ascent")
    finally:
        engine.dispose()

    def counts(found: UtilityUse | None) -> tuple:
        assert found is not None
        return found.maps, [(k.kind, k.used, k.unused) for k in found.kinds]

    assert out is not None
    assert {p.name: counts(p.utility) for p in out.players} == {
        "Ace": (4, [("smoke", 2, 16), ("ultimate", 1, 16)]),
        "Bee": (3, [("smoke", 1, 24)]),
        "Cid": (1, []),
    }
    assert counts(out.utility) == (4, [("smoke", 3, 40), ("ultimate", 1, 16)])
    assert ascent is not None
    assert counts(ascent.utility) == (1, [("smoke", 0, 4), ("ultimate", 0, 4)])


# with a map, agents are ranked by the player's last LAST_MAPS maps on it; the counts stay the
# player's maps on that map
def test_agents_on_a_map_rank_by_the_last_maps_there(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    engine = build_db.write(tmp_path / "build.duckdb")
    monkeypatch.setattr(players, "LAST_MAPS", 1)
    try:
        with engine.connect() as conn:
            lotus = players.build(conn, TANGO, "all", "lotus")
            everywhere = players.build(conn, TANGO, "all")
    finally:
        engine.dispose()
    assert lotus is not None
    assert everywhere is not None
    bee = next(p for p in lotus.players if p.name == "Bee")
    # Bee's last map was on sova; omen was played twice
    assert [(a.agent, a.games.count, a.games.total) for a in bee.agents] == [
        ("sova", 1, 3),
        ("omen", 2, 3),
    ]
    bee_all = next(p for p in everywhere.players if p.name == "Bee")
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


# the five of the team's latest map, on the agents of its last time on the map asked
def test_the_next_five_need_a_map_the_team_has_played(tmp_path: Path) -> None:
    tables = build_db.tables()
    game, (_, played, *_) = list(build_db.GAMES.items())[-1]
    five = {"Ace": "jett", "Bee": "omen", "Cid": "sova", "Dee": "viper", "Eli": "astra"}
    tables["rosters"] = [
        {
            "game_id": game,
            "team_id": TANGO,
            "player_id": name,
            "player_name": name,
            "character_name": agent,
        }
        for name, agent in five.items()
    ]
    engine = build_db.write(tmp_path / "build.duckdb", tables)
    try:
        with engine.connect() as conn:
            here = players.build(conn, TANGO, "all", played)
            anywhere = players.build(conn, TANGO, "all")
    finally:
        engine.dispose()
    assert here is not None
    assert anywhere is not None
    assert {(x.player, x.agent, x.before.count, x.before.total) for x in here.next_five} == {
        (name, agent, 1, 1) for name, agent in five.items()
    }
    assert {x.second for x in here.next_five} == {None}
    assert here.next_last is not None
    assert (here.next_last.days, here.next_last.recent) == (0, True)
    assert anywhere.next_five == []
    assert anywhere.next_last is None
