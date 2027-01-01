from typing import TYPE_CHECKING, Any, NamedTuple

if TYPE_CHECKING:
    from datetime import datetime

type Rows = dict[type[Any], list[Any]]


class TeamRow(NamedTuple):
    id: int
    slug: str
    name: str
    short_name: str
    country_code: str | None
    region: str | None
    main_colour: str | None
    is_tracked: bool


class PlayerRow(NamedTuple):
    id: int
    slug: str
    name: str
    country_code: str | None
    region: str | None


class LeagueRow(NamedTuple):
    id: int
    slug: str
    name: str
    region: str | None
    is_international: bool


class TournamentRow(NamedTuple):
    id: int
    league_id: int
    slug: str
    name: str
    year: int
    tier: str | None
    tier_type: str


class PatchRow(NamedTuple):
    id: int
    major: int
    minor: int
    name: str
    game_version: str


class MapRow(NamedTuple):
    id: int
    slug: str
    name: str
    metres_wide: float


class AgentRow(NamedTuple):
    id: int
    slug: str
    name: str
    role: str


class AbilityRow(NamedTuple):
    id: int
    agent_id: int | None
    slug: str
    name: str
    slot: str | None
    kind: str


class WeaponRow(NamedTuple):
    id: int
    slug: str
    name: str
    kind: str
    price: int


class MatchRow(NamedTuple):
    id: int
    tournament_id: int
    stage: str | None
    group_name: str | None
    best_of: int | None
    started_at: datetime
    team_1_id: int
    team_2_id: int
    status: str
    team_1_score: int | None
    team_2_score: int | None
    excluded_reason: str | None


class VetoStepRow(NamedTuple):
    match_id: int
    step_number: int
    action: str
    team_id: int | None
    map_id: int


class GameRow(NamedTuple):
    id: int
    match_id: int
    game_number: int
    map_id: int
    patch_id: int | None
    started_at: datetime
    duration_seconds: int | None
    source: str


class TeamGameRow(NamedTuple):
    game_id: int
    team_id: int
    opponent_id: int
    start_side: str | None
    is_winner: bool
    rounds_won: int
    plants: int | None
    defuses: int | None
    orbs: int | None


class PlayerGameRow(NamedTuple):
    game_id: int
    player_id: int
    team_id: int
    agent_id: int | None
    kills: int | None
    deaths: int | None
    assists: int | None
    damage_dealt: int | None
    damage_taken: int | None
    head_hits: int | None
    plants: int | None
    defuses: int | None
    orbs: int | None


class AssistPairRow(NamedTuple):
    game_id: int
    killer_id: int
    assister_id: int
    kills: int


class RoundRow(NamedTuple):
    game_id: int
    round_number: int
    win_type: str | None
    is_after_timeout: bool | None
    decided_at: float | None
    ended_at: float | None


class TeamRoundRow(NamedTuple):
    game_id: int
    round_number: int
    team_id: int
    side: str | None
    is_winner: bool | None


class PlayerRoundRow(NamedTuple):
    game_id: int
    round_number: int
    player_id: int
    team_id: int
    kills: int
    deaths: int
    assists: int
    head_hits: int
    damage_dealt: int | None
    damage_taken: int | None
    orbs: int
    has_first_kill: bool | None
    has_planted: bool
    has_defused: bool
    has_survived: bool | None
    has_used_ultimate: bool | None
    primary_weapon_id: int | None
    sidearm_id: int | None
    kept_weapon_id: int | None
    shield: str | None
    credits_before_buy: int | None
    credits_after_buy: int | None
    loadout_value: int | None


class PlayerRoundWeaponRow(NamedTuple):
    game_id: int
    round_number: int
    player_id: int
    weapon_id: int
    kills: int


class PlayerRoundAbilityRow(NamedTuple):
    game_id: int
    round_number: int
    player_id: int
    ability_id: int
    unused: int


class KillRow(NamedTuple):
    game_id: int
    event_number: int
    round_number: int
    happened_at: float
    killer_id: int
    victim_id: int
    killer_team_id: int
    victim_team_id: int
    assister_ids: list[int]
    killer_x: float | None
    killer_y: float | None
    victim_x: float | None
    victim_y: float | None
    weapon_id: int | None
    ability_id: int | None
    is_headshot: bool | None


class DamageRow(NamedTuple):
    game_id: int
    event_number: int
    round_number: int
    happened_at: float
    attacker_id: int
    victim_id: int
    attacker_team_id: int
    victim_team_id: int
    weapon_id: int | None
    ability_id: int | None
    amount: int
    body_part: str | None
    attacker_x: float | None
    attacker_y: float | None
    victim_x: float | None
    victim_y: float | None


class CastRow(NamedTuple):
    game_id: int
    event_number: int
    round_number: int
    happened_at: float
    player_id: int
    team_id: int
    ability_id: int
    x: float | None
    y: float | None
    look_x: float | None
    look_y: float | None
    look_z: float | None


class SpikeRow(NamedTuple):
    game_id: int
    event_number: int
    round_number: int
    happened_at: float
    player_id: int | None
    team_id: int
    action: str
    x: float | None
    y: float | None


class OrbRow(NamedTuple):
    game_id: int
    event_number: int
    round_number: int
    happened_at: float
    player_id: int
    team_id: int
    x: float | None
    y: float | None


class OtherDeathRow(NamedTuple):
    game_id: int
    event_number: int
    round_number: int
    happened_at: float
    victim_id: int
    victim_team_id: int
    killer_id: int | None
    cause: str


class ReviveRow(NamedTuple):
    game_id: int
    event_number: int
    round_number: int
    happened_at: float
    player_id: int
    team_id: int
    reviver_id: int


class MovementRow(NamedTuple):
    game_id: int
    player_id: int
    round_number: int
    team_id: int
    xs: list[float | None]
    ys: list[float | None]


class TeamStatsRow(NamedTuple):
    game_id: int
    team_id: int
    stats: str


class PlayerStatsRow(NamedTuple):
    game_id: int
    player_id: int
    stats: str


LISTS: dict[type[Any], str] = {
    TeamRow: "teams",
    PlayerRow: "players",
    LeagueRow: "leagues",
    TournamentRow: "tournaments",
    PatchRow: "patches",
    MapRow: "maps",
    AgentRow: "agents",
    AbilityRow: "abilities",
    WeaponRow: "weapons",
}
MATCHES: dict[type[Any], str] = {
    MatchRow: "matches",
    VetoStepRow: "veto_steps",
    GameRow: "games",
    TeamGameRow: "team_games",
    PlayerGameRow: "player_games",
    AssistPairRow: "assist_pairs",
    RoundRow: "rounds",
    TeamRoundRow: "team_rounds",
    PlayerRoundRow: "player_rounds",
    PlayerRoundWeaponRow: "player_round_weapons",
    PlayerRoundAbilityRow: "player_round_abilities",
    KillRow: "events.kills",
    DamageRow: "events.damage",
    CastRow: "events.casts",
    SpikeRow: "events.spike",
    OrbRow: "events.orbs",
    OtherDeathRow: "events.other_deaths",
    ReviveRow: "events.revives",
    MovementRow: "events.movement",
    TeamStatsRow: "raw.team_games",
    PlayerStatsRow: "raw.player_games",
}
