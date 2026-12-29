from sqlalchemy import (
    BigInteger,
    Boolean,
    Column,
    DateTime,
    Double,
    Integer,
    MetaData,
    String,
    Table,
)

# Each row's source identifies its feed: `grid` (the starter data) or `open_access`.
metadata = MetaData()


def _table(name: str, *columns: Column) -> Table:
    return Table(name, metadata, *columns, Column("source", String, nullable=False))


games = _table(
    "games",
    Column("series_id", String),
    Column("game_id", String),
    Column("game_number", Integer),
    Column("map", String),
    Column("patch", String),
    Column("started_at", DateTime(timezone=True)),
    Column("finished", String),
    Column("winner_team_id", String),
    Column("team1_id", String),
    Column("team1_name", String),
    Column("team1_side", String),
    Column("team1_score", Integer),
    Column("team2_id", String),
    Column("team2_name", String),
    Column("team2_side", String),
    Column("team2_score", Integer),
    Column("session", String),
    Column("session_valid", String),
    Column("event", String),
    Column("stage", String),
    Column("file", String),
    Column("ability_supplement", String),
)

rosters = _table(
    "rosters",
    Column("series_id", String),
    Column("game_id", String),
    Column("game_number", String),
    Column("team_id", String),
    Column("team_name", String),
    Column("side", String),
    Column("player_id", String),
    Column("player_name", String),
    Column("character_id", String),
    Column("character_name", String),
    Column("participation_status", String),
    Column("session", String),
)

players = _table(
    "players",
    Column("player_id", String),
    Column("name", String),
    Column("other_names", String),
    Column("latest_team_id", String),
    Column("latest_team_name", String),
    Column("team_ids", String),
    Column("series_count", String),
    Column("first_seen", String),
    Column("last_seen", String),
)

rounds = _table(
    "rounds",
    Column("game_id", String),
    Column("round", BigInteger),
    Column("team_id", String),
    Column("side", String),
    Column("won", Boolean),
    Column("win_type", String),
    Column("decided", Boolean),
)

loadouts = _table(
    "loadouts",
    Column("game_id", String),
    Column("round", BigInteger),
    Column("player_id", String),
    Column("team_id", String),
    Column("side", String),
    Column("agent", String),
    Column("loadout", BigInteger),
    Column("money", BigInteger),
    Column("items", String),
    Column("sniper", String),
    Column("op_source", String),
    Column("unused", String),
    Column("ult", Boolean),
)

kills = _table(
    "kills",
    Column("game_id", String),
    Column("round", BigInteger),
    Column("t", Double),
    Column("killer_id", String),
    Column("killer_team", String),
    Column("victim_id", String),
    Column("victim_team", String),
    Column("weapon", String),
    Column("kx", Double),
    Column("ky", Double),
    Column("vx", Double),
    Column("vy", Double),
)

plants = _table(
    "plants",
    Column("game_id", String),
    Column("round", BigInteger),
    Column("t", Double),
    Column("player_id", String),
    Column("team_id", String),
    Column("x", Double),
    Column("y", Double),
    Column("attackers_alive", BigInteger),
    Column("attackers_far", BigInteger),
)

sniper_positions = _table(
    "sniper_positions",
    Column("game_id", String),
    Column("round", BigInteger),
    Column("t", Double),
    Column("player_id", String),
    Column("team_id", String),
    Column("weapon", String),
    Column("x", Double),
    Column("y", Double),
)

attacker_positions = _table(
    "attacker_positions",
    Column("game_id", String),
    Column("round", BigInteger),
    Column("t", Double),
    Column("window_end", BigInteger),
    Column("player_id", String),
    Column("team_id", String),
    Column("alive", Boolean),
    Column("x", Double),
    Column("y", Double),
)

defender_positions = _table(
    "defender_positions",
    Column("game_id", String),
    Column("round", BigInteger),
    Column("t", Double),
    Column("window_end", BigInteger),
    Column("player_id", String),
    Column("team_id", String),
    Column("alive", Boolean),
    Column("x", Double),
    Column("y", Double),
)

damage_events = _table(
    "damage_events",
    Column("game_id", String),
    Column("round", BigInteger),
    Column("t", Double),
    Column("attacker_id", String),
    Column("attacker_team", String),
    Column("victim_id", String),
    Column("victim_team", String),
    Column("damage_source", String),
    Column("amount", BigInteger),
    Column("body_part", String),
    Column("ax", Double),
    Column("ay", Double),
    Column("vx", Double),
    Column("vy", Double),
)

orb_captures = _table(
    "orb_captures",
    Column("game_id", String),
    Column("round", BigInteger),
    Column("t", Double),
    Column("player_id", String),
    Column("team_id", String),
    Column("x", Double),
    Column("y", Double),
)

defuses = _table(
    "defuses",
    Column("game_id", String),
    Column("round", BigInteger),
    Column("t", Double),
    Column("player_id", String),
    Column("team_id", String),
    Column("step", String),
    Column("x", Double),
    Column("y", Double),
)

spike_events = _table(
    "spike_events",
    Column("game_id", String),
    Column("round", BigInteger),
    Column("t", Double),
    Column("player_id", String),
    Column("team_id", String),
    Column("action", String),
    Column("x", Double),
    Column("y", Double),
)

round_times = _table(
    "round_times",
    Column("game_id", String),
    Column("round", BigInteger),
    Column("freeze_seconds", Double),
    Column("live_seconds", Double),
    Column("end_seconds", Double),
)

round_clock = _table(
    "round_clock",
    Column("game_id", String),
    Column("round", BigInteger),
    Column("t", Double),
    Column("seconds", Double),
)

timeouts = _table(
    "timeouts",
    Column("game_id", String),
    Column("round", BigInteger),
    Column("t", Double),
    Column("seconds", Double),
)

side_choices = _table(
    "side_choices",
    Column("series_id", String),
    Column("seq", BigInteger),
    Column("team_id", String),
    Column("side", String),
    Column("map", String),
)

abilities = _table(
    "abilities",
    Column("game_id", String),
    Column("round", BigInteger),
    Column("t", Double),
    Column("player_id", String),
    Column("team_id", String),
    Column("side", String),
    Column("ability", String),
    Column("x", Double),
    Column("y", Double),
    Column("precise", Boolean),
    Column("slot", String),
    Column("vx", Double),
    Column("vy", Double),
    Column("vz", Double),
)

vetoes = _table(
    "vetoes",
    Column("series_id", String),
    Column("seq", BigInteger),
    Column("team_id", String),
    Column("action", String),
    Column("map", String),
)

game_team = _table(
    "game_team",
    Column("game_id", String),
    Column("series_id", String),
    Column("game_number", Integer),
    Column("map", String),
    Column("patch", String),
    Column("started_at", DateTime(timezone=True)),
    Column("event", String),
    Column("stage", String),
    Column("team_id", String),
    Column("team_name", String),
    Column("opp_id", String),
    Column("opp_name", String),
    Column("score", Integer),
    Column("opp_score", Integer),
    Column("won", Boolean),
)

team_round = _table(
    "team_round",
    Column("game_id", String),
    Column("round", BigInteger),
    Column("team_id", String),
    Column("side", String),
    Column("won", Boolean),
    Column("win_type", String),
    Column("decided", Boolean),
    Column("map", String),
    Column("patch", String),
    Column("opp_id", String),
    Column("loadout", BigInteger),
    Column("operators", BigInteger),
    Column("buy", String),
)

series_team = _table(
    "series_team",
    Column("series_id", String),
    Column("team_id", String),
    Column("team_name", String),
    Column("opp_id", String),
    Column("opp_name", String),
    Column("event", String),
    Column("stage", String),
    Column("started_at", DateTime(timezone=True)),
    Column("maps_won", BigInteger),
    Column("maps_lost", BigInteger),
    Column("won", Boolean),
)

comps = _table(
    "comps",
    Column("game_id", String),
    Column("team_id", String),
    Column("comp", String),
)

casts = _table(
    "casts",
    Column("game_id", String),
    Column("round", BigInteger),
    Column("t", Double),
    Column("player_id", String),
    Column("team_id", String),
    Column("side", String),
    Column("ability", String),
    Column("x", Double),
    Column("y", Double),
    Column("precise", Boolean),
    Column("slot", String),
    Column("vx", Double),
    Column("vy", Double),
    Column("vz", Double),
    Column("agent", String),
)

ingest_report = _table(
    "ingest_report",
    Column("metric", String),
    Column("value", BigInteger),
)
