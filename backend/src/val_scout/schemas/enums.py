from enum import StrEnum


class ErrorCode(StrEnum):
    team_not_found = "team_not_found"
    window_not_found = "window_not_found"
    no_games_in_window = "no_games_in_window"
    no_round_detail = "no_round_detail"
    not_recorded = "not_recorded"
    map_not_found = "map_not_found"
    invalid_opponent = "invalid_opponent"
    same_team = "same_team"
    invalid_request = "invalid_request"
    map_required = "map_required"
    not_found = "not_found"
    method_not_allowed = "method_not_allowed"
    rate_limited = "rate_limited"
    unauthorized = "unauthorized"


class OpponentReason(StrEnum):
    no_games_in_window = "no_games_in_window"


class Unit(StrEnum):
    rounds = "rounds"
    maps = "maps"
    series = "series"
    casts = "casts"
    deaths = "deaths"
    attackers = "attackers"
    duels = "duels"
    steps = "steps"
    lines = "lines"
    spots = "spots"
    cards = "cards"


class Side(StrEnum):
    attacker = "attacker"
    defender = "defender"


class Kind(StrEnum):
    placeable = "placeable"
    recon = "recon"
    smoke = "smoke"
    wall = "wall"
    stall = "stall"
    flash = "flash"
    other = "other"


class Role(StrEnum):
    duelist = "duelist"
    initiator = "initiator"
    controller = "controller"
    sentinel = "sentinel"


class WindowKind(StrEnum):
    all = "all"
    season = "season"
    event = "event"
    meta = "meta"
    range = "range"
    season_range = "season_range"
    event_range = "event_range"


class HealthStatus(StrEnum):
    ok = "ok"
    no_data = "no_data"


class Feature(StrEnum):
    players = "players"
    habits = "habits"
    veto = "veto"
    overview = "overview"
    operator = "operator"
    operator_timing = "operator_timing"
    operator_outlaw = "operator_outlaw"
    operator_marshal = "operator_marshal"
    operator_odin = "operator_odin"
    operator_judge = "operator_judge"
    operator_timing_outlaw = "operator_timing_outlaw"
    operator_timing_marshal = "operator_timing_marshal"
    operator_timing_odin = "operator_timing_odin"
    operator_timing_judge = "operator_timing_judge"
    maps_utility = "maps_utility"
    maps_fights = "maps_fights"
    spots = "spots"
    matchup = "matchup"
    counters = "counters"
    accuracy = "accuracy"
    rating = "rating"
    veto_form = "veto_form"
    protect = "protect"
    spike = "spike"
    history = "history"
    replay = "replay"
    review = "review"
    filters = "filters"


class Weapon(StrEnum):
    operator = "operator"
    outlaw = "outlaw"
    marshal = "marshal"
    odin = "odin"
    judge = "judge"


class HistoryHow(StrEnum):
    played = "played"
    held = "held"


def weapon_feature(base: Feature, weapon: Weapon) -> Feature:
    return base if weapon == Weapon.operator else Feature(f"{base}_{weapon}")


OPERATOR_FEATURES = frozenset(weapon_feature(Feature.operator, w) for w in Weapon)
TIMING_FEATURES = frozenset(weapon_feature(Feature.operator_timing, w) for w in Weapon)


class HabitKey(StrEnum):
    pace = "pace"
    trade = "trade"
    operator_gun_buys = "operator_gun_buys"
    post_plant = "post_plant"
    spacing = "spacing"
    pistol = "pistol"
    utility_5 = "utility_5"
    light_buy = "light_buy"
    comp = "comp"


class HabitTest(StrEnum):
    correlation = "correlation"
    brier_skill = "brier_skill"
    share_gain = "share_gain"


class VetoAction(StrEnum):
    ban = "ban"
    pick = "pick"
    decider = "decider"


class RoundWinner(StrEnum):
    team = "team"
    opponent = "opponent"


class StepWho(StrEnum):
    team = "team"
    opponent = "opponent"


class SpikeAct(StrEnum):
    planted = "planted"
    defuse_started = "defuse_started"
    defused = "defused"


class RoundEnd(StrEnum):
    elimination = "elimination"
    spike = "spike"
    defuse = "defuse"
    time = "time"


class GunSource(StrEnum):
    bought = "bought"
    kept = "kept"
    dropped = "dropped"
    passed = "passed"


class VetoWho(StrEnum):
    team = "team"
    opponent = "opponent"
    both = "both"


class VetoVerdict(StrEnum):
    habit = "habit"
    too_few = "too_few"


class CounterRule(StrEnum):
    operator_hold = "operator_hold"
    operator_agent = "operator_agent"
    best_win_rate = "best_win_rate"
    most_played = "most_played"


class SuggestionAction(StrEnum):
    ban = "ban"
    pick = "pick"
    hold = "hold"
    cast = "cast"


class BuyKind(StrEnum):
    pistol = "pistol"
    eco = "eco"
    half = "half"
    full = "full"


class Stance(StrEnum):
    forward = "forward"
    held_back = "held_back"
    none = "none"


class SpotHabit(StrEnum):
    theirs = "theirs"
    seen = "seen"
    standard = "standard"


class AccuracyKind(StrEnum):
    veto_first_ban = "veto_first_ban"
    veto_pick = "veto_pick"
    veto_decider = "veto_decider"
    first_ban_in_event = "first_ban_in_event"
    comp = "comp"
    spots_own = "spots_own"
    spots_standard = "spots_standard"
    spots_player = "spots_player"
    spots_player_placeable = "spots_player_placeable"
    spots_concentration = "spots_concentration"
    spots_own_across_events = "spots_own_across_events"
    spots_standard_across_events = "spots_standard_across_events"
    counter_still_holds = "counter_still_holds"
    aim_direction = "aim_direction"
    operator_kill_angle = "operator_kill_angle"
    utility_hit_cells = "utility_hit_cells"
    review_lines = "review_lines"
    agent_pool_last20_on_map = "agent_pool_last20_on_map"
    next_agent = "next_agent"
    next_five = "next_five"
    trait_survived_per_round = "trait_survived_per_round"
    operator_hold = "operator_hold"
    operator_agent = "operator_agent"
    operator_holder_agent = "operator_holder_agent"
    outlaw_holder_agent = "outlaw_holder_agent"
    operator_timing_windows = "operator_timing_windows"
    protect_best_win_rate = "protect_best_win_rate"
    protect_most_played = "protect_most_played"
    round_chance = "round_chance"
    win_estimate = "win_estimate"
    win_estimate_under_ready = "win_estimate_under_ready"
    habit_light_buy_recent = "habit_light_buy_recent"
    habit_pace_attacker_across_events = "habit_pace_attacker_across_events"
    overview_economy_across_events = "overview_economy_across_events"
    operator_holder_at_agent_select = "operator_holder_at_agent_select"
    operator_hold_by_buy = "operator_hold_by_buy"
    operator_setup_cell = "operator_setup_cell"
    operator_forward_share = "operator_forward_share"
    operator_holder_forward_share = "operator_holder_forward_share"
    operator_possession_shift = "operator_possession_shift"
    utility_next_spot = "utility_next_spot"
    sentinel_utility_next_spot = "sentinel_utility_next_spot"
    map_record_vs_overall = "map_record_vs_overall"
    self_scout_utility = "self_scout_utility"
    stacked_placeables = "stacked_placeables"
    smoke_by_window = "smoke_by_window"
    wall_flash_combo = "wall_flash_combo"
    flash_combos = "flash_combos"
    flash_chain = "flash_chain"


class AccuracyResult(StrEnum):
    holds_up = "holds_up"
    record_only = "record_only"
    too_few_games = "too_few_games"


class SampleUnit(StrEnum):
    games = "games"
    teams = "teams"
    series = "series"
    tries = "tries"
    pairs = "pairs"


class FightKind(StrEnum):
    kill = "kill"
    death = "death"


class HistoryKind(StrEnum):
    overview_record = "overview_record"
    overview_economy = "overview_economy"
    match_history = "match_history"
    replay = "replay"
    maps_utility = "maps_utility"
    players_agents = "players_agents"
    operator_counts = "operator_counts"
    spots_seen = "spots_seen"
    overview_duels = "overview_duels"


class ComboKind(StrEnum):
    flash_wall = "flash_wall"
    flash_smoke = "flash_smoke"
    wall_smoke = "wall_smoke"
    flash_combo = "flash_combo"
    flash_chain = "flash_chain"
