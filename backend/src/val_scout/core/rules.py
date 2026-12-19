# Counting rules; what the hosted app may hold is in core/floor.py.

from val_scout.core.evidence import Evidence
from val_scout.schemas.enums import (
    HabitKey,
    HabitStrength,
    HabitTest,
    Side,
    SpotHabit,
)

# the app database's shape: bump when an exported table or answer changes, so a database exported
# by older code stops at start instead of answering wrong
# 13: hide one-map habit rates and correct missing or unnamed player answers
# 12: preserve units of rates hidden by the one-game remainder rule
# 11: catalog_windows per team, health from the manifest, `slug`, hidden n = 1 of any unit;
# 10: veto and spot markers; 9: answer key without side/agent/player/slice, samples on every
# count, handle floor
# 14: outline bounds and spot evidence use kept games and decided rounds
# 8: veto `usual`/`thin`, habit `seen`, sheet chips; 7: per-team counters
# 15: reversed-kill tracking, aligned veto rates, hidden matchup totals, unique keys
# 16: window eligibility, distinct-game nearby casts, hidden timing stances, unique event keys
# 17: meta window (latest patches until 5 maps) in filters and every windowed answer
# 18: habit notes computed by `val-scout evaluate`, one per habit and tested side
# 24: economy table, round win rate per buy kind with its loadout bounds
# 23: Operator pickups seen through kills, with their precise flag
# 22: veto follow rules ranked by a shrunk rate
# 21: map layers and spots sit on the catalog minimap and carry their frame
# 20: veto `decider` per map, hidden by the one-series remainder rule
# 26: patch-range windows (season or event with a patch range), window kinds, filters with patches
# 27: Operator answers per weapon (Outlaw, Marshal, Odin), league weapon table in the reference
# 31: filters: `also` aliases, patch seasons and events, opponents rows
# 30: Operator `by_agent` (rounds held by the holder's agent)
# 29: the Operator, timing and utility map against one opponent (`opponent` in the key)
# 28: last-N maps windows (`last-5`, `last-10`, `last-20`), kind `last`
# 32: the Judge as a fifth Operator-page weapon (answers, timing stances and layer)
# 33: spots against one opponent, the spots' ability tables settled across windows and
# opponents, filters opponents with their maps per window
# 34: reference `evaluation` rows (team and league x/n per held-out test), habit notes `hit` and
# `league`, the `steps` unit
# 35: an answer stored as one zstd frame per row (`Packed`)
# 36: veto answers carry the active map `pool`; the plan names a first ban after one series
# 38: Operator timing, overview and matchup counters carry the evidence marker; counters carry
# `evidence` and `test`, eco_threat and the outline tables are gone
# 39: the likely Operator and Outlaw holder by agent (undone in 47)
# 40: `/players` with a map ranks agents by the last 20 maps on it (`evidence`, `test`)
# 41: `/spots` spots carry `callout`, the nearest named area of the map (core/callouts.py)
# 37: one evidence marker (`evidence`, `test`) replaces repeats, verdicts, chips and the spot habit
# 42: habits carry `shrunk` and `strength`, strongest first; reference tests carry `strength`
# 44: the Operator holder by latest agent (undone in 47); the agent pool test comes from
# `val-scout evaluate`
# 43: a spot cast by one player carries `owner` and the player spot tests
# 45: aligned with the League app: `maps` on every filters count, `opponents` with their maps
# in /filters, `competition` on a team, `scope` on /filters, `reason` on every invalid opponent
# 46: one spot-selection module, the sheet pool is `VetoOut.pool`, `abilities` of the utility layer
# stored at export, habit `operator` named `operator_gun_buys`, no `window` on /counters
# 47: the Operator `main_holder` is the player with most rounds again, no `holder_evidence` or
# `holder_test`
# 48: the player spot tests are counted by `val-scout evaluate` on the served rule, held out by
# event
# 49: habit `light_buy`, the light buy in the round after a lost pistol, held out by event
# 50: `/players` `follow_ups`: what followed a player's casts of one ability, history
# 51: `/operator/timing` carries `league`, the league's stance in each window
# 52: a follow-up whose count the remainder rule hid keeps no `shrunk`
# 53: `/site-read`: where the attackers stand at 20, 40, 60 and 100 s and the site then planted
# 54: the game count is `played` in the stored filters (was `maps`)
# 55: the casts per ability the utility layer draws are `drawn` on the /spots ability table, the
# utility layer has no `abilities`
# 56: the veto `usual` rows are suggestion rows (`subject`, `action`, `rate`, `league`, `map`,
# `side`, `why`)
# 57: a counter's `near` is `clear_with`, ranked by the share of the opponent's casts of the
# ability near the spot (x/n)
# 58: habits are ordered furthest from the league first (was strongest repeat first)
# 59: the Operator, Outlaw and Judge answers carry `by_player` and the whole page counted per agent
# and per player (`hold`, `by_buy`, `won_with`, `won_without`, `opening_duels`); Marshal and Odin
# keep no `by_agent`
# 60: `/overview` `sides`: the round win rate per side
# 61: site-read cells under 8 rounds are not listed and are settled across windows; the Operator
# holder relations (per side, buy, wins, duels, agents against players) are checked again; holder
# rows carry `maps`; `scope` echoes the cut; `/players` marks each player, not the block; a
# habit's strength comes from the evaluation
# 62: per-map filter windows are settled across nested windows
# 64: main merged in: no count is hidden for privacy (no one-game rule, remainders, unit rule or
# map cell floor, no `suppressed` table or `below_privacy_floor`); holders under HOLDER_LEAST maps
# are served with the thin mark; last-N windows for every team with more than N maps
# 63: site-read league cells are settled across windows sharing the same league population
# 65: the map win chance (`rating` answers, `/win-chance`, `/matchup` `win`, reference `win_bands`)
# 66: `/protect`: the maps of the team the opponents' first ban takes (`protect` answers)
# 67: `/players` `traits`: survived per round (ranked in its main agent) and Operator survival
# 68: `/flags`; one flag threshold (30%+ over 8+ rounds); counter evidence from the tests
# 69: the tests also hold attack pace and economy by buy out across events
# 70: the map win chance is `WinEstimate` (`chance`, `band`, `records`), test `win_estimate`
# 71: early-cast habits (history), `recent` on the light-buy habit, tests of the leftovers
# 72: one early-cast habit, history and replay answers, window dates, Last N opponent slices
# 73: Operator timing marker from its test, review lines, spot concentration and card check
# 74: early plant site read from casts, aim line on spot cards
# 75: early site read marked against the league read; agent pool marker from its test
# 76: API sync with the LoL app: `flags`, `played` and `ranked` on traits, `kind` and a list
#     `shown` on replay steps, `played` on players, no `wins` on teams, required window lists
# 77: `/overview` `buys`: pistol conversion and bonus, and each buy against the other team's buy
# 78: the win chance under 10 maps has its own test, `win_estimate_under_ready`, and marker
# 79: team names without GRID's "(1)", "(2)"; sister teams take their league
# 80: /maps/operator lists the Operator kill lines (killer cell to victim cell)
EXPORT_VERSION = 80

# held out in time, 2025 VCT Americas: first ban named after one series, 46/112 hits vs 33/112 after
# two (+0.116 [+0.062, +0.177]), named on 85% of steps vs 58%
FIRST_BAN_LEAST = 1
PICK_LEAST = 2  # series: a pick or decider is history only (about 0 over a random map of the pool)
DECIDER_LEAST = 2

ECO_LOADOUT = 10_000  # credits: a team loadout under this is an eco ...
HALF_LOADOUT = 20_000  # ... under this a half buy, from it a full buy
REGULATION_ROUNDS = (
    24  # rounds numbered above this are overtime, where every player resets to 5,000
)
LIGHT_LOADOUT = 4_000  # credits: from this loadout, the round after a lost pistol is a light buy
GUN_BUYS = ("half", "full")  # gun rounds: neither pistol nor eco
EARLY = 20.0  # s after the buy phase: a first kill before this is an early first kill
TRADE_WINDOW = 5.0  # s: a death is traded when a teammate kills the killer within this time
SIDES = ["attacker", "defender"]
SPAWN_T = -40  # s: buy-phase casts after this, before the round, mark a side's spawn
OFF_IMAGE_SHARE = 0.01  # at most 1 in 100 positions of a map may fall off its image
ROUND_SECONDS = 100  # s: sniper positions later in the round are left out
# the time windows of the round (s after the buy phase): the Operator's stances by time and the
# site read; the site read samples the attackers once at the end of each
TIME_WINDOWS = ((0, 20), (20, 40), (40, 60), (60, ROUND_SECONDS))
LINE_KILLS = 2  # a kill line repeats: at least this many kills from this many rounds
LINES_PER_SIDE = 12  # the most kill lines kept per side
FORWARD = 0.05  # share of the spawn-to-spawn distance past the nearest site: a forward setup

# habits the repeat tests showed as history only: earlier games do not forecast later ones
HISTORY_ONLY = frozenset({HabitKey.pistol, HabitKey.utility_5})
SIDE_TESTED = frozenset(
    {HabitKey.pace, HabitKey.post_plant, HabitKey.spacing}
)  # the others pool the sides

EARLY_CAST_SECONDS = 5  # s after the buy phase: the first casts the early share counts

# pseudo-units (rounds, deaths or attackers) of the league's rate in a team's shrunk rate, tuned on
# 2025 events and held out on 2026 events (research archive: every shrunk rate beat the raw one).
# This is the k the habits serve and the k `val-scout evaluate` tests them with (`shrink_of`); the
# strength of a habit is read from that evaluation (`services/habits.py` `strengths`).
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


# the side a habit's test is keyed by: pace, post_plant and spacing are tested per side, the rest
# pool the sides
def tested_side(key: HabitKey, side: Side | None) -> Side | None:
    return side if key in SIDE_TESTED else None


# the lowest value of a held-out statistic for strong, moderate and weak (research archive: rank
# correlation and share gain from effect sizes; Brier skill only measured as weak, 0.01 to 0.05)
STRENGTH_CUTOFFS = {
    HabitTest.correlation: (0.50, 0.30, 0.10),
    HabitTest.share_gain: (0.20, 0.10, 0.03),
    HabitTest.brier_skill: (float("inf"), 0.05, 0.01),
}


# none unless the 95% interval is above 0
def strength_of(statistic: HabitTest, value: float | None, low: float | None) -> HabitStrength:
    if value is None or low is None or low <= 0:
        return HabitStrength.none
    strong, moderate, weak = STRENGTH_CUTOFFS[statistic]
    if value >= strong:
        return HabitStrength.strong
    if value >= moderate:
        return HabitStrength.moderate
    return HabitStrength.weak if value >= weak else HabitStrength.none


# Utility follow-up (`/players` `follow_ups`): a cast of an initiator's non-ultimate ability in
# the first ROUND_SECONDS of the round is followed up when a teammate kills within FOLLOW_SECONDS of
# it, the victim within FOLLOW_RADIUS (centimetres) of the caster's position (the caster's, not
# where the utility landed: a proxy). The player x ability rate is shrunk towards the league's
# for that ability by FOLLOW_SHRINK casts; a player with fewer than FOLLOW_LEAST casts of an
# ability is not shown.
INITIATORS = ("sova", "fade", "breach", "skye", "kay/o", "gekko", "tejo")
FOLLOW_SECONDS = 5.0
FOLLOW_RADIUS = 2_000
FOLLOW_LEAST = 50
FOLLOW_SHRINK = 100
FOLLOW_TEST = "utility_follow_up"

AGENT_POOL_TEST = "agent_pool_last20_on_map"

SITE_READ_TEST = "site_read"
SITE_READ_CASTS_TEST = "site_read_casts"
AIM_TEST = "aim_direction"
SITE_PRIOR = (
    30  # rounds: a team's earlier site split is shrunk towards the league's before it forecasts
)
CAST_READ_ENDS = (5, 10, 15)  # s: the site read from casts, before the position read starts at 20 s
SITE_LEAST = 4  # earlier rounds of the team and of the league in a cell before it is forecast

WIN_CHANCE_TEST = "win_estimate"
WIN_UNDER_READY_TEST = "win_estimate_under_ready"
PACE_ACROSS_TEST = "habit_pace_attacker_across_events"
ECONOMY_ACROSS_TEST = "overview_economy_across_events"
LIGHT_RECENT_TEST = "habit_light_buy_recent"
LIGHT_RECENT_SERIES = 3  # the last series blended into a light-buy rate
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
FLAG_HOLD_TEST = "flag_operator_hold"
FLAG_AGENT_TEST = "flag_operator_agent"
TRAIT_SURVIVED_TEST = "trait_survived_per_round"
TRAIT_LEAST_ROUNDS = 150  # rounds: a trait is ranked from this many
PROTECT_BEST_TEST = "protect_best_win_rate"
PROTECT_PLAYED_TEST = "protect_most_played"
PROTECT_BEST_LEAST = 3  # maps: a map needs this many before it is the best by win rate
PROTECT_PLAYED_LEAST = 5  # maps in the pool before the most played map is named
VETO_TEST = "veto_first_ban"  # the test behind a first ban in the meta window


# the key in /api/reference `tests` of a habit's test
def habit_test(key: HabitKey, side: Side | None) -> str:
    side = tested_side(key, side)
    return f"habit.{key}.{side}" if side else f"habit.{key}"


def habit_evidence(key: HabitKey) -> Evidence:
    return Evidence.history if key in HISTORY_ONLY else Evidence.repeats


# a spot's evidence and test: theirs repeats, standard is tested history, seen has no test
SPOT_CLAIMS = {
    SpotHabit.theirs: (Evidence.repeats, "spots_own"),
    SpotHabit.standard: (Evidence.history, "spots_standard"),
    SpotHabit.seen: (Evidence.history, None),
}

# A setup habit whose casts are all one named player's is a player habit; `val-scout evaluate`
# holds it out by event (evaluate/spots_player.py, docs/evaluation.md).
PLAYER_SETUP_T = 10.0  # s: the player cut's setup time
SPOT_PLAYER_TEST = "spots_player"
SPOT_PLACEABLE_TEST = "spots_player_placeable"

# Repeat test (`val-scout evaluate`, docs/evaluation.md): spots in at least HABIT_GAMES maps and
# HABIT_SHARE of maps return in later maps well above other teams; under STANDARD_SHARE, barely.
HABIT_GAMES = 4
HABIT_SHARE = 0.8
STANDARD_SHARE = 0.4
STANDARD_GAP = 10
SETUP_T = 20.0  # s: the habit test covered setups, casts before this time of the round


# HABIT_GAMES is separate from the THIN gate. The gap, in percentage points, distinguishes a
# team's habit from a league-wide lineup. Only setups (most casts before SETUP_T) were tested;
# later spots can be "seen" at most.
def habit(games: int, of: int, gap: int, *, setup: bool = True) -> SpotHabit:
    if of and games >= HABIT_GAMES and games / of >= HABIT_SHARE and gap >= STANDARD_GAP:
        return SpotHabit.theirs if setup else SpotHabit.seen
    if not of or games / of < STANDARD_SHARE or gap < STANDARD_GAP:
        return SpotHabit.standard
    return SpotHabit.seen
