from datetime import UTC, datetime

from val_scout.schemas.enums import (
    HabitKey,
    Side,
    SpotHabit,
    Weapon,
)

FORECAST_FROM = datetime(2026, 7, 1, tzinfo=UTC)
AGENTS_FROM = datetime(2026, 1, 1, tzinfo=UTC)

REGULATION_ROUNDS = 24
HALF_ROUNDS = 12
LIGHT_LOADOUT = 4_000
GUN_BUYS = ("half", "full")
MONEY_FROM, MONEY_TO = 4, 11
MONEY_ERRORS = 2
EARLY = 20.0
SEEN_MOST_MIN_TOTAL = 8
PLANT_EARLY = 40.0
TRADE_WINDOW = 5.0
STAND_SECONDS = 20
SIDES = ["attacker", "defender"]
SPAWN_T = -40
ROUND_SECONDS = 100
TIME_WINDOWS = ((0, 20), (20, 40), (40, 60), (60, ROUND_SECONDS))
UTILITY_BUCKETS = ((0, 5), (5, 10), (10, 15), (15, 20), (20, 40), (40, 60), (60, 100))
SMOKE_BY = (10, 20, 30, 45)
SMOKES_TOGETHER = 2
COMBO_SECONDS = 3.0
CHAIN_SECONDS = 2.0
LATE_MAP = 3
LURK_CM = 3000
LURK_ALIVE = 4
LURK_WINDOWS = (20, 40, 60)
DUEL_FLASH_SECONDS = 2.0
FORWARD = 0.05

EARLY_CAST_SECONDS = 5

SHRINK: dict[tuple[HabitKey, Side | None], int] = {
    (HabitKey.pace, Side.attacker): 100,
    (HabitKey.pace, Side.defender): 300,
    (HabitKey.trade, Side.attacker): 300,
    (HabitKey.trade, Side.defender): 300,
    (HabitKey.operator_gun_buys, Side.attacker): 100,
    (HabitKey.operator_gun_buys, Side.defender): 100,
    (HabitKey.post_plant, Side.attacker): 100,
    (HabitKey.spacing, Side.attacker): 300,
    (HabitKey.pistol, None): 300,
    (HabitKey.light_buy, None): 100,
    **{(k, side): 100 for k in (HabitKey.utility_5,) for side in (Side.attacker, Side.defender)},
}


def shrink_of(key: HabitKey, side: Side | None = None) -> int:
    return SHRINK.get((key, side)) or SHRINK[key, Side.attacker]


AGENT_POOL_TEST = "agent_pool_last20_on_map"
NEXT_AGENT_TEST = "next_agent"
NEXT_FIVE_TEST = "next_five"

AIM_TEST = "aim_direction"
ANGLE_TEST = "operator_kill_angle"
ANGLE_WEAPON = Weapon.operator
HITS_TEST = "utility_hit_cells"

WIN_CHANCE_TEST = "win_estimate"
WIN_UNDER_READY_TEST = "win_estimate_under_ready"
PACE_ACROSS_TEST = "habit_pace_attacker_across_events"
ECONOMY_ACROSS_TEST = "overview_economy_across_events"
ROUND_CELL_MIN = 30
ROUND_SIDE_MIN = 100
ROUND_SHRINK = 10
TURNING_ROUNDS = 3
TOP_ABILITIES_PER_MAP = 5
LIGHT_RECENT_TEST = "habit_light_buy_recent"
LIGHT_RECENT_SERIES = 3
LIGHT_RECENT_WEIGHT = 10
OPERATOR_WINDOWS_TEST = "operator_timing_windows"
UTILITY_EARLY_5_TEST = "habit.utility_5"
SPOTS_OWN_ACROSS_TEST = "spots_own_across_events"
SPOTS_STANDARD_ACROSS_TEST = "spots_standard_across_events"
HOLDER_AGENT_TEST = "operator_holder_agent"
OUTLAW_HOLDER_AGENT_TEST = "outlaw_holder_agent"
REVIEW_LINES_TEST = "review_lines"
CONCENTRATION_TEST = "spots_concentration"
CARD_HOLDS_TEST = "counter_still_holds"
FIRST_BAN_EVENT_TEST = "first_ban_in_event"
FLAG_HOLD_TEST = "operator_hold"
FLAG_AGENT_TEST = "operator_agent"
TRAIT_SURVIVED_TEST = "trait_survived_per_round"
TRAIT_LEAST_ROUNDS = 150
PROTECT_BEST_TEST = "protect_best_win_rate"
PROTECT_PLAYED_TEST = "protect_most_played"
PROTECT_BEST_LEAST = 3
PROTECT_PLAYED_LEAST = 5


PLAYER_SETUP_T = 10.0
SPOT_PLAYER_TEST = "spots_player"
SPOT_PLACEABLE_TEST = "spots_player_placeable"

HABIT_GAMES = 4
HABIT_SHARE = 0.8
STANDARD_SHARE = 0.4
STANDARD_GAP = 10
SETUP_T = 20.0


def habit(games: int, of: int, gap: int, *, setup: bool = True) -> SpotHabit:
    if of and games >= HABIT_GAMES and games / of >= HABIT_SHARE and gap >= STANDARD_GAP:
        return SpotHabit.theirs if setup else SpotHabit.seen
    if not of or games / of < STANDARD_SHARE or gap < STANDARD_GAP:
        return SpotHabit.standard
    return SpotHabit.seen


STACK_CASTS = 3
