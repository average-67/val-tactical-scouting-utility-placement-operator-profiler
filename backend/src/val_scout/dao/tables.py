from sqlalchemy import ARRAY, Boolean, Column, DateTime, Double, Integer, MetaData, String, Table
from sqlalchemy.dialects.postgresql import JSONB

SCHEMA = "api"
metadata = MetaData(schema=SCHEMA)

games = Table(
    "games",
    metadata,
    Column("game", Integer),
    Column("series", Integer),
    Column("game_number", Integer),
    Column("map", String),
    Column("patch", String),
    Column("started_at", DateTime(timezone=True)),
    Column("event", String),
    Column("event_key", String),
    Column("league", String),
    Column("season", Integer),
    Column("team_1", String),
    Column("team_2", String),
    Column("rounds_1", Integer),
    Column("rounds_2", Integer),
    Column("winner", String),
    Column("stage", String),
    Column("best_of", Integer),
    Column("detail", Boolean),
)

rosters = Table(
    "rosters",
    metadata,
    Column("game", Integer),
    Column("team", String),
    Column("player", Integer),
    Column("agent", String),
    Column("detail", Boolean),
    Column("kills", Integer),
    Column("deaths", Integer),
    Column("assists", Integer),
    Column("orbs", Integer),
)

weapon_kills = Table(
    "weapon_kills",
    metadata,
    Column("game", Integer),
    Column("team", String),
    Column("player", Integer),
    Column("weapon", String),
    Column("kills", Integer),
    Column("detail", Boolean),
)

round_counts = Table(
    "round_counts",
    metadata,
    Column("game", Integer),
    Column("team", String),
    Column("player", Integer),
    Column("attack_rounds", Integer),
    Column("defense_rounds", Integer),
    Column("survived", Integer),
    Column("plants", Integer),
    Column("defuses", Integer),
    Column("kills_2", Integer),
    Column("kills_3", Integer),
    Column("kills_4", Integer),
    Column("kills_5", Integer),
    Column("detail", Boolean),
)

assists = Table(
    "assists",
    metadata,
    Column("game", Integer),
    Column("team", String),
    Column("killer", Integer),
    Column("assister", Integer),
    Column("kills", Integer),
    Column("detail", Boolean),
)

rounds = Table(
    "rounds",
    metadata,
    Column("game", Integer),
    Column("round", Integer),
    Column("team", String),
    Column("side", String),
    Column("won", Boolean),
    Column("win_type", String),
    Column("detail", Boolean),
)

round_facts = Table(
    "round_facts",
    metadata,
    Column("game", Integer),
    Column("round", Integer),
    Column("team", String),
    Column("side", String),
    Column("won", Boolean),
    Column("loadout", Integer),
    Column("credits", Integer),
    Column("buy", String),
    Column("weapons", ARRAY(String)),
    Column("opening_at", Double),
    Column("opening_won", Boolean),
    Column("opening_killer", Integer),
    Column("opening_victim", Integer),
    Column("planted_at", Double),
    Column("attackers_alive", Integer),
    Column("attackers_far", Integer),
)

loadouts = Table(
    "loadouts",
    metadata,
    Column("game", Integer),
    Column("round", Integer),
    Column("team", String),
    Column("side", String),
    Column("won", Boolean),
    Column("player", Integer),
    Column("agent", String),
    Column("weapon", String),
    Column("sidearm", String),
    Column("used_ultimate", Boolean),
    Column("gun_from", String),
)

unused_abilities = Table(
    "unused_abilities",
    metadata,
    Column("game", Integer),
    Column("team", String),
    Column("player", Integer),
    Column("ability", String),
    Column("unused", Integer),
)

kills = Table(
    "kills",
    metadata,
    Column("game", Integer),
    Column("map", String),
    Column("round", Integer),
    Column("t", Double),
    Column("event_number", Integer),
    Column("killer", Integer),
    Column("killer_team", String),
    Column("killer_side", String),
    Column("victim", Integer),
    Column("victim_team", String),
    Column("weapon", String),
    Column("killer_u", Double),
    Column("killer_v", Double),
    Column("victim_u", Double),
    Column("victim_v", Double),
    Column("assisters", ARRAY(Integer)),
    Column("ability", String),
)

damage = Table(
    "damage",
    metadata,
    Column("game", Integer),
    Column("map", String),
    Column("round", Integer),
    Column("attacker", Integer),
    Column("attacker_team", String),
    Column("attacker_side", String),
    Column("victim", Integer),
    Column("victim_team", String),
    Column("ability", String),
    Column("amount", Integer),
    Column("body_part", String),
    Column("victim_u", Double),
    Column("victim_v", Double),
)

casts = Table(
    "casts",
    metadata,
    Column("game", Integer),
    Column("map", String),
    Column("round", Integer),
    Column("t", Double),
    Column("event_number", Integer),
    Column("team", String),
    Column("side", String),
    Column("player", Integer),
    Column("agent", String),
    Column("ability", String),
    Column("slot", String),
    Column("u", Double),
    Column("v", Double),
    Column("view_x", Double),
    Column("view_y", Double),
    Column("view_z", Double),
)

spike = Table(
    "spike",
    metadata,
    Column("game", Integer),
    Column("round", Integer),
    Column("t", Double),
    Column("player", Integer),
    Column("team", String),
    Column("action", String),
    Column("u", Double),
    Column("v", Double),
)

orbs = Table(
    "orbs",
    metadata,
    Column("game", Integer),
    Column("map", String),
    Column("round", Integer),
    Column("team", String),
    Column("side", String),
    Column("u", Double),
    Column("v", Double),
)

stands = Table(
    "stands",
    metadata,
    Column("game", Integer),
    Column("map", String),
    Column("round", Integer),
    Column("team", String),
    Column("side", String),
    Column("player", Integer),
    Column("weapon", String),
    Column("us", ARRAY(Double)),
    Column("vs", ARRAY(Double)),
)

vetoes = Table(
    "vetoes",
    metadata,
    Column("series", Integer),
    Column("step", Integer),
    Column("action", String),
    Column("team", String),
    Column("map", String),
    Column("side_by", String),
    Column("side", String),
)

teams = Table(
    "teams",
    metadata,
    Column("team", String),
    Column("name", String),
    Column("tracked", Boolean),
    Column("tag", String),
    Column("country", String),
    Column("region", String),
    Column("colour", String),
)

players = Table(
    "players",
    metadata,
    Column("player", Integer),
    Column("name", String),
    Column("country", String),
    Column("region", String),
)

versions = Table(
    "versions",
    metadata,
    Column("load", Integer),
    Column("evaluation", Integer),
)

evaluations = Table(
    "evaluations",
    metadata,
    Column("id", Integer),
    Column("result", JSONB),
    schema="data_loading",
)
