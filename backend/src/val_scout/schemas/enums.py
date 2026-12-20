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


# why a 422 `invalid_opponent` names a `reason` param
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
    steps = "steps"  # veto steps: one team's ban or pick in one series, or the decider
    lines = "lines"  # sheet lines: one spot of a team on a map and side in one played map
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


# one stored answer kind per team endpoint (app.duckdb `answers.feature`)
class Feature(StrEnum):
    players = "players"
    habits = "habits"
    veto = "veto"
    overview = "overview"
    operator = "operator"
    operator_timing = "operator_timing"
    # the Operator's answers are stored as `operator`; each other weapon has its own feature
    operator_outlaw = "operator_outlaw"
    operator_marshal = "operator_marshal"
    operator_odin = "operator_odin"
    operator_judge = "operator_judge"
    operator_timing_outlaw = "operator_timing_outlaw"
    operator_timing_marshal = "operator_timing_marshal"
    operator_timing_odin = "operator_timing_odin"
    operator_timing_judge = "operator_timing_judge"
    maps_utility = "maps_utility"
    spots = "spots"
    matchup = "matchup"  # stored: per pair, the counters the opponent cast near
    counters = "counters"  # stored only: a team's counter spots, for the matchup
    accuracy = "accuracy"  # the one league-wide answer, keyed by nothing else
    rating = "rating"
    protect = "protect"
    history = "history"  # stored only: a team's series and maps, cut by the route
    replay = "replay"  # stored only: a team's veto replays
    review = "review"  # stored only: a team's sheet lines scored on played series
    filters = "filters"  # stored only: the filter menus, per team and map


class Weapon(StrEnum):
    operator = "operator"
    outlaw = "outlaw"
    marshal = "marshal"
    odin = "odin"
    judge = "judge"


def weapon_feature(base: Feature, weapon: Weapon) -> Feature:
    return base if weapon == Weapon.operator else Feature(f"{base}_{weapon}")


OPERATOR_FEATURES = frozenset(weapon_feature(Feature.operator, w) for w in Weapon)
TIMING_FEATURES = frozenset(weapon_feature(Feature.operator_timing, w) for w in Weapon)


class HabitKey(StrEnum):
    pace = "pace"
    trade = "trade"
    operator_gun_buys = "operator_gun_buys"  # Operators held in half and full buys only
    post_plant = "post_plant"
    spacing = "spacing"
    pistol = "pistol"
    utility_5 = "utility_5"  # share of casts in the first 5 s after the buy phase
    light_buy = "light_buy"  # the round after a lost pistol: a loadout of 4,000 credits or more
    comp = "comp"


# how a repeat test scores a habit: 0 means the earlier games do not forecast the later ones
class HabitTest(StrEnum):
    correlation = "correlation"
    brier_skill = "brier_skill"
    share_gain = "share_gain"


# the tests a `test` field names; a unit test keeps it equal to the
# keys `core/rules.py` builds
class CheckKey(StrEnum):
    agent_pool_last20_on_map = "agent_pool_last20_on_map"
    aim_direction = "aim_direction"
    operator_kill_angle = "operator_kill_angle"
    utility_hit_cells = "utility_hit_cells"
    counter_still_holds = "counter_still_holds"
    first_ban_in_event = "first_ban_in_event"
    habit_comp = "habit.comp"
    habit_light_buy = "habit.light_buy"
    habit_operator_gun_buys = "habit.operator_gun_buys"
    habit_pace = "habit.pace"
    habit_pace_attacker = "habit.pace.attacker"
    habit_pace_defender = "habit.pace.defender"
    habit_pistol = "habit.pistol"
    habit_post_plant = "habit.post_plant"
    habit_post_plant_attacker = "habit.post_plant.attacker"
    habit_post_plant_defender = "habit.post_plant.defender"
    habit_spacing = "habit.spacing"
    habit_spacing_attacker = "habit.spacing.attacker"
    habit_spacing_defender = "habit.spacing.defender"
    habit_trade = "habit.trade"
    habit_utility_5 = "habit.utility_5"
    habit_light_buy_recent = "habit_light_buy_recent"
    habit_pace_attacker_across_events = "habit_pace_attacker_across_events"
    operator_agent = "operator_agent"
    operator_hold = "operator_hold"
    operator_holder_agent = "operator_holder_agent"
    operator_timing_windows = "operator_timing_windows"
    outlaw_holder_agent = "outlaw_holder_agent"
    overview_economy_across_events = "overview_economy_across_events"
    protect_best_win_rate = "protect_best_win_rate"
    protect_most_played = "protect_most_played"
    review_lines = "review_lines"
    spots_concentration = "spots_concentration"
    spots_own = "spots_own"
    spots_own_across_events = "spots_own_across_events"
    spots_player = "spots_player"
    spots_player_placeable = "spots_player_placeable"
    spots_standard = "spots_standard"
    spots_standard_across_events = "spots_standard_across_events"
    trait_survived_per_round = "trait_survived_per_round"
    veto_decider = "veto_decider"
    veto_first_ban = "veto_first_ban"
    veto_pick = "veto_pick"
    round_chance = "round_chance"
    win_estimate = "win_estimate"
    win_estimate_under_ready = "win_estimate_under_ready"


class VetoAction(StrEnum):
    ban = "ban"
    pick = "pick"
    decider = "decider"


# the team's veto history the held-out test reads: its meta window, its season, or everything before
class VetoWindow(StrEnum):
    meta = "meta"
    season = "season"
    all = "all"


class RoundWinner(StrEnum):
    team = "team"
    opponent = "opponent"


class VetoWho(StrEnum):
    team = "team"
    opponent = "opponent"
    both = "both"


# how the evaluation groups the plan's steps (not in any answer)
class VetoVerdict(StrEnum):
    habit = "habit"  # a first ban in the meta window: the part that was tested to repeat
    history = "history"  # what they did before; no repeat test behind it
    too_few = "too_few"  # no map named: under 2 repeats of a first ban or pick


class CounterRule(StrEnum):
    operator_hold = "operator_hold"  # holds the Operator in a large share of a side's rounds
    operator_agent = "operator_agent"  # one agent's player holds it in most of those rounds
    best_win_rate = "best_win_rate"  # the opponent's first ban took the team's best map
    most_played = "most_played"  # the opponent's first ban took the team's most played map


# what a suggestion row says to do about its subject
class SuggestionAction(StrEnum):
    ban = "ban"  # the map the team bans first
    pick = "pick"  # the map the team picks
    hold = "hold"  # the Operator: who holds it and when
    cast = "cast"  # an ability the team casts from one place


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


# what one accuracy row tests and what a flag is about: the tested calls, named once
class AccuracyKind(StrEnum):
    veto_first_ban = "veto_first_ban"  # the veto plan's first ban
    veto_pick = "veto_pick"
    veto_decider = "veto_decider"
    first_ban_in_event = "first_ban_in_event"  # the map banned first within one event
    comp = "comp"  # the composition played on a map
    spots_own = "spots_own"  # a utility spot in 4+ maps and 80%+ of them
    spots_standard = "spots_standard"
    spots_player = "spots_player"  # the named owner of a spot
    spots_player_placeable = "spots_player_placeable"
    spots_concentration = "spots_concentration"
    spots_own_across_events = "spots_own_across_events"
    spots_standard_across_events = "spots_standard_across_events"
    counter_still_holds = "counter_still_holds"  # a counter card on the next series
    aim_direction = "aim_direction"
    operator_kill_angle = "operator_kill_angle"
    utility_hit_cells = "utility_hit_cells"
    review_lines = "review_lines"  # the sheet's lines on the series played
    agent_pool_last20_on_map = "agent_pool_last20_on_map"
    trait_survived_per_round = "trait_survived_per_round"
    operator_hold = "operator_hold"  # a flag: the Operator held in a share of a side's rounds
    operator_agent = "operator_agent"  # a flag: one agent holds it in a share of the rounds held
    operator_holder_agent = "operator_holder_agent"
    outlaw_holder_agent = "outlaw_holder_agent"
    operator_timing_windows = "operator_timing_windows"
    protect_best_win_rate = "protect_best_win_rate"  # a flag: the map their first ban takes
    protect_most_played = "protect_most_played"
    round_chance = "round_chance"  # the round strip: the live chance before each round
    win_estimate = "win_estimate"
    win_estimate_under_ready = "win_estimate_under_ready"
    habit_light_buy_recent = "habit_light_buy_recent"
    habit_pace_attacker_across_events = "habit_pace_attacker_across_events"
    overview_economy_across_events = "overview_economy_across_events"
    # tested in the research archive only (backend/src/val_scout/data/accuracy_snapshot.json)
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


# what a test found, in the words a coach reads
class AccuracyResult(StrEnum):
    holds_up = "holds_up"  # the held-out test passed: the call is a flag
    record_only = "record_only"  # tested, does not predict the next games: shown as what happened
    too_few_games = "too_few_games"  # too few games to test


# served numbers shown as a record, with no test and no claim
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


# the casts of one team in one round that make a combo, by the seconds between two of them
class ComboKind(StrEnum):
    flash_wall = "flash_wall"  # the tested call (`/accuracy` wall_flash_combo)
    flash_smoke = "flash_smoke"
    wall_smoke = "wall_smoke"
    flash_combo = "flash_combo"  # flash_wall or flash_smoke: the tested call (flash_combos)
    flash_chain = "flash_chain"  # two flashes close together: a record (`/accuracy` flash_chain)
