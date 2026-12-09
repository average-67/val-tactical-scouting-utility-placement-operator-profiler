# The app database's shape (its privacy floor is core/floor.py) and the counting rules.

from val_scout.schemas.enums import HabitKey, SpotHabit

# the app database's shape: bump when an exported table or answer changes, so a database exported
# by older code stops at start instead of answering wrong
# 13: hide one-map habit rates and correct missing or unnamed player answers
# 12: preserve units of rates hidden by the one-game remainder rule
# 11: catalog_windows per team, health from the manifest, `slug`, hidden n = 1 of any unit;
# 10: veto and spot markers; 9: answer key without side/agent/player/slice, samples on every
# count, handle floor
# 8: veto `usual`/`thin`, habit `seen`, sheet chips; 7: per-team counters
EXPORT_VERSION = 13

# Counting rules behind the numbers.
ECO_LOADOUT = 10_000  # credits: a team loadout under this is an eco ...
HALF_LOADOUT = 20_000  # ... under this a half buy, from it a full buy
GUN_BUYS = ("half", "full")  # gun rounds: neither pistol nor eco
EARLY = 20.0  # s after the buy phase: a first kill before this is an early first kill
TRADE_WINDOW = 5.0  # s: a death is traded when a teammate kills the killer within this time
ROUND_SECONDS = 100  # s: sniper positions later in the round are left out
FORWARD = 0.05  # share of the spawn-to-spawn distance past the nearest site: a forward setup

# habits the repeat tests showed as history only: earlier games do not forecast later ones
HISTORY_ONLY = frozenset({HabitKey.pistol})

# The spot habit test: a spot is the team's habit when used in at least HABIT_GAMES maps and in at
# least HABIT_SHARE of its maps (spots seen this way came back in 65% of later maps vs 49% for
# other teams; under STANDARD_SHARE they match: 19% vs 19%), and its share beats the league's by
# STANDARD_GAP points, else it is a standard.
HABIT_GAMES = 4
HABIT_SHARE = 0.8
STANDARD_SHARE = 0.4
STANDARD_GAP = 10
SETUP_T = 20.0  # s: the habit test covered setups, casts before this time of the round


# The rule has its own tested minimum (`HABIT_GAMES` maps), separate from the `THIN` gate on a
# share's range.
#
# `gap` is the team's share minus the league's, in points: a spot the whole league uses is a
# standard lineup, not a habit of this team. Only a `setup` (most casts before `SETUP_T`) can be
# "theirs": the repeat test covered setups only, so a later spot stays "seen" at best.
def habit(games: int, of: int, gap: int, *, setup: bool = True) -> SpotHabit:
    if of and games >= HABIT_GAMES and games / of >= HABIT_SHARE and gap >= STANDARD_GAP:
        return SpotHabit.theirs if setup else SpotHabit.seen
    if not of or games / of < STANDARD_SHARE or gap < STANDARD_GAP:
        return SpotHabit.standard
    return SpotHabit.seen
