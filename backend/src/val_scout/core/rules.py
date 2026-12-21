# Counting rules; what the hosted app may hold is in core/floor.py.

from val_scout.core.evidence import Evidence
from val_scout.schemas.enums import (
    HabitKey,
    Side,
    SpotHabit,
    Weapon,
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
# 80: API v2: /accuracy, /flags gathers the tested calls, `Share` count/total, `window` and
# `games` in place of `scope`, no `evidence`/`test`/`thin`/`strength` fields
# 81: utility kind `wall`; `/maps/utility` cells carry their nearest `callout`
# 82: `/history` rows say `review`; `/replay/{series}`, `/review/{series}`; win chance in
# `/matchup` only; `/filters` slim
# 83: per-answer diet: no `/overview` buy matrix or loadout bounds, no `seen`, `operator_gun_buys`
# or `utility_5` on /habits, `operator_survival` on players, `gun_buys` and the league figure on
# /operator
# 84 golden round 2: Operator window cells (M7), weapon tiers and holder agents (M5, M6),
# readiness and between maps (M9, M10), stacked utility and rounds per utility cell (M8)
# 85: `comps` in /filters, the `comp` cut on /habits (M14), spot `by_buy` (M11), player
# openings and game refs (M12), `cells_any` for the difference heatmap (M13)
# 86: golden Should round: utility by time, smokes by, combos, duels (S1-S3), bonus, macro,
# seen most (S4, S7), round strip (S6), lurks and early or late maps (S5, S8), map board, Operator
# possession per map (S9)
# 87: rate tests carry no hit counts in the accuracy snapshot
# 88: no composition filter: `/filters` loses `comps`, `/habits` loses `comp`
# 89: since 2025-01-01 and page events by default (only page teams get answers); ratings fit
# once a day
# 90: aim `to_cell` and estimated Blaze `wall` on /spots, Operator `angles` on /maps/operator,
# `hits` on /maps/utility, tests operator_kill_angle and utility_hit_cells
# 91: no last-N windows (`last-5`, `last-10`, `last-20`, kind `last`); no page used them
# 92: round-detail features count games with round detail only (not result-only Open Access)
# 93: a map with no round-detail game answers 404 no_round_detail; `games` of a detail map answer
# counts its detail maps; filters windows carry `detail`, overview maps carry `detail`
# 94: unserved patch ranges in /filters carry `detail`; accuracy rows carry `maps` and `teams`
# 95: every from-to stretch of a team's own patches is a served window (`patches-<a>-<b>`)
# 96: `kills` on /maps/operator: the cells the weapon's holders killed from
# 97: `sight_lines` on /maps/operator: the cone a holder kills in from each top spot
# 98: `/players` fights: kills, deaths, damage assists, damage, head hits, first kills and
#     deaths, KAST, survival, clutches per player, side, agent and map; guns, defence site and
#     last maps
# 99: `/players` `weapon_kills` and `trades`; `/overview` `buy_mix` per side beside the league
# 101: `/players` `big_rounds`; `/overview` `buy_vs` and `buy_style`; `/history` `maps[].duels`;
# `/maps/fights` where a team kills from and dies
# 102: `/players` `gun_wins` per gun beside the league; `/maps/fights` cells per weapon
# 103: `league_sight_lines` on /maps/operator: the same cones over every other team; `/maps/fights`
# serves `sight_lines` and `ranges` for every gun and the players behind a place; place names moved
# to the middle of their zone; `/spike`; `bearing` and `pitch` of an aim and `metre` on /spots
EXPORT_VERSION = 103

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
HALF_ROUNDS = 12  # rounds of the first half: a team ahead after them has the half lead
LIGHT_LOADOUT = 4_000  # credits: from this loadout, the round after a lost pistol is a light buy
GUN_BUYS = ("half", "full")  # gun rounds: neither pistol nor eco
EARLY = 20.0  # s after the buy phase: a first kill before this is an early first kill
SEEN_MOST_MIN_TOTAL = 8  # rounds or maps: a seen-most row needs this many
PLANT_EARLY = 40.0  # s after the buy phase: a plant before this is an early plant
TRADE_WINDOW = 5.0  # s: a death is traded when a teammate kills the killer within this time
STAND_SECONDS = 20  # s: a defender's place in the round is where he stood this far into it
SIDES = ["attacker", "defender"]
SPAWN_T = -40  # s: buy-phase casts after this, before the round, mark a side's spawn
OFF_IMAGE_SHARE = 0.01  # at most 1 in 100 positions of a map may fall off its image
ROUND_SECONDS = 100  # s: sniper positions later in the round are left out
# the time windows of the round (s after the buy phase): the Operator's stances by time and the
# site read; the site read samples the attackers once at the end of each
TIME_WINDOWS = ((0, 20), (20, 40), (40, 60), (60, ROUND_SECONDS))
# the windows of the round clock (s) of the utility kinds by time, and the first-smoke marks of the
# tested call (MV-210)
UTILITY_BUCKETS = ((0, 5), (5, 10), (10, 15), (15, 20), (20, 40), (40, 60), (60, 100))
SMOKE_BY = (10, 20, 30, 45)
SMOKES_TOGETHER = 2  # smokes in one window that make a round one of 2+ smokes
COMBO_SECONDS = 3.0  # s between two casts of a combo (MV-234, MV-280)
CHAIN_SECONDS = 2.0  # s between two flashes of a fast chain (MV-281, a record)
LATE_MAP = 3  # a map from this place in the series on is a late map (the decider included)
LURK_CM = 3000  # a player this far (30 m) from the mean of the other attackers lurks
LURK_ALIVE = 4  # attackers alive in a window before it counts for lurking
LURK_WINDOWS = (20, 40, 60)  # s into the round: the stored attacker position windows read
DUEL_FLASH_SECONDS = 2.0  # s before a first kill in which a teammate's flash makes it a flash duel
FORWARD = 0.05  # share of the spawn-to-spawn distance past the nearest site: a forward setup

# habits the repeat tests showed as history only: earlier games do not forecast later ones
HISTORY_ONLY = frozenset({HabitKey.pistol, HabitKey.utility_5})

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
TURNING_ROUNDS = 3  # rounds a map lists as turning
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
FLAG_HOLD_TEST = "operator_hold"
FLAG_AGENT_TEST = "operator_agent"
TRAIT_SURVIVED_TEST = "trait_survived_per_round"
TRAIT_LEAST_ROUNDS = 150  # rounds: a trait is ranked from this many
PROTECT_BEST_TEST = "protect_best_win_rate"
PROTECT_PLAYED_TEST = "protect_most_played"
PROTECT_BEST_LEAST = 3  # maps: a map needs this many before it is the best by win rate
PROTECT_PLAYED_LEAST = 5  # maps in the pool before the most played map is named
VETO_TEST = "veto_first_ban"  # the test behind a first ban in the meta window


def habit_evidence(key: HabitKey) -> Evidence:
    return Evidence.history if key in HISTORY_ONLY else Evidence.repeats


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


STACK_CASTS = 3  # casts of one kind in one area that make a round stacked there
