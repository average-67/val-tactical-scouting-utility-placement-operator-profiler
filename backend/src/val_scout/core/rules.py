from val_scout.core.evidence import Evidence
from val_scout.schemas.enums import (
    HabitKey,
    Side,
    SpotHabit,
    Weapon,
)

# raise when an exported table or answer changes: an older database then stops at start
EXPORT_VERSION = 103

# held out in time, 2025 VCT Americas: first ban named after one series, 46/112 hits vs 33/112 after
# two (+0.116 [+0.062, +0.177]), named on 85% of steps vs 58%
FIRST_BAN_LEAST = 1
PICK_LEAST = 2  # series: a pick or decider is history only (about 0 over a random map of the pool)
DECIDER_LEAST = 2

ECO_LOADOUT = 10_000  # credits: a team loadout under this is an eco ...
HALF_LOADOUT = 20_000  # ... under this a half buy, from it a full buy
# rounds numbered above this are overtime, where every player resets to 5,000 credits
REGULATION_ROUNDS = 24
HALF_ROUNDS = 12
LIGHT_LOADOUT = 4_000  # credits: from this loadout, the round after a lost pistol is a light buy
GUN_BUYS = ("half", "full")
EARLY = 20.0  # s after the buy phase
SEEN_MOST_MIN_TOTAL = 8  # rounds or maps
PLANT_EARLY = 40.0  # s after the buy phase
TRADE_WINDOW = 5.0  # s: a death is traded when a teammate kills the killer within this time
STAND_SECONDS = 20  # s: a defender's place in the round is where he stood this far into it
SIDES = ["attacker", "defender"]
SPAWN_T = -40  # s: buy-phase casts after this, before the round, mark a side's spawn
OFF_IMAGE_SHARE = 0.01  # at most 1 in 100 positions of a map may fall off its image
ROUND_SECONDS = 100  # s: sniper positions later in the round are left out
# s after the buy phase; the site read samples the attackers at the end of each window
TIME_WINDOWS = ((0, 20), (20, 40), (40, 60), (60, ROUND_SECONDS))
# s; also the first-smoke marks of the tested call
UTILITY_BUCKETS = ((0, 5), (5, 10), (10, 15), (15, 20), (20, 40), (40, 60), (60, 100))
SMOKE_BY = (10, 20, 30, 45)
SMOKES_TOGETHER = 2
COMBO_SECONDS = 3.0  # s
CHAIN_SECONDS = 2.0  # s
LATE_MAP = 3  # a map from this place in the series on is a late map (the decider included)
LURK_CM = 3000  # a player this far (30 m) from the mean of the other attackers lurks
LURK_ALIVE = 4  # attackers alive in a window before it counts for lurking
LURK_WINDOWS = (20, 40, 60)  # s into the round: the stored attacker position windows read
DUEL_FLASH_SECONDS = 2.0  # s before a first kill in which a teammate's flash makes it a flash duel
FORWARD = 0.05  # share of the spawn-to-spawn distance past the nearest site: a forward setup

# habits the repeat tests showed as history only: earlier games do not forecast later ones
HISTORY_ONLY = frozenset({HabitKey.pistol, HabitKey.utility_5})

EARLY_CAST_SECONDS = 5  # s after the buy phase

# pseudo-units (rounds, deaths or attackers) of the league's rate in a team's shrunk rate, tuned on
# 2025 events, held out on 2026 events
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


# a habit's k; the habits tested on the sides pooled (trade, the Operator buys) have one k for both
def shrink_of(key: HabitKey, side: Side | None = None) -> int:
    return SHRINK.get((key, side)) or SHRINK[key, Side.attacker]


AGENT_POOL_TEST = "agent_pool_last20_on_map"

AIM_TEST = "aim_direction"
ANGLE_TEST = "operator_kill_angle"
ANGLE_WEAPON = Weapon.operator
HITS_TEST = "utility_hit_cells"

WIN_CHANCE_TEST = "win_estimate"
WIN_UNDER_READY_TEST = "win_estimate_under_ready"
PACE_ACROSS_TEST = "habit_pace_attacker_across_events"
ECONOMY_ACROSS_TEST = "overview_economy_across_events"
ROUND_CHANCE_TEST = "round_chance"
ROUND_CELL_MIN = (
    30  # earlier team-rounds a (side, both buys, score state) cell needs to give a chance
)
ROUND_SIDE_MIN = 100  # earlier team-rounds a side needs; the cell's rate is shrunk to the side's
ROUND_SHRINK = 10  # pseudo-rounds of the side rate in that blend
TURNING_ROUNDS = 3
LIGHT_RECENT_TEST = "habit_light_buy_recent"
LIGHT_RECENT_SERIES = 3
LIGHT_RECENT_WEIGHT = 10  # pseudo-rounds of the shrunk rate in that blend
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
VETO_TEST = "veto_first_ban"


def habit_evidence(key: HabitKey) -> Evidence:
    return Evidence.history if key in HISTORY_ONLY else Evidence.repeats


# a setup habit whose casts are all one player's is a player habit;
# `val-scout evaluate` holds it out by event
PLAYER_SETUP_T = 10.0
SPOT_PLAYER_TEST = "spots_player"
SPOT_PLACEABLE_TEST = "spots_player_placeable"

# Repeat test (`val-scout evaluate`, docs/evaluation.md): spots in at least HABIT_GAMES maps and
# HABIT_SHARE of maps return in later maps well above other teams; under STANDARD_SHARE, barely.
HABIT_GAMES = 4
HABIT_SHARE = 0.8
STANDARD_SHARE = 0.4
STANDARD_GAP = 10
SETUP_T = 20.0  # s: the habit test covered setups, casts before this time of the round


# The gap, in percentage points, tells a team's habit from a league-wide lineup. Only setups
# (most casts before SETUP_T) were tested; later spots are "seen" at most.
def habit(games: int, of: int, gap: int, *, setup: bool = True) -> SpotHabit:
    if of and games >= HABIT_GAMES and games / of >= HABIT_SHARE and gap >= STANDARD_GAP:
        return SpotHabit.theirs if setup else SpotHabit.seen
    if not of or games / of < STANDARD_SHARE or gap < STANDARD_GAP:
        return SpotHabit.standard
    return SpotHabit.seen


STACK_CASTS = 3
