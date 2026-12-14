# The one place that decides which of a team's spots a page shows, so /spots, /counters, /matchup
# and /sheet cannot disagree on what a setup, a strong habit or a defence spot is.

from typing import TYPE_CHECKING

from val_scout.core.counters import MIN_ROUNDS, SPOT_LEAGUE_GAP, SPOT_SHARE, qualifies
from val_scout.core.evidence import THIN
from val_scout.core.floor import MIN_GAMES
from val_scout.schemas.enums import Side

if TYPE_CHECKING:
    from val_scout.core.evidence import Rate
    from val_scout.core.points import Point
    from val_scout.schemas.spots import Spot

COUNTERS = 3  # defence spots per map in /matchup
DEFAULTS = 3  # setups per map in /sheet


# a setup: most of the spot's casts come before 20 s (the habit test covered setups only)
def is_setup(early_x: int, early_n: int) -> bool:
    return 2 * early_x > early_n


# no league sample: nothing to be above (the spots answer never calls it a habit either)
def _above_league(own: Rate, league: Rate) -> bool:
    if league.hidden or league.n == 0:
        return False
    return round(own.x / own.n - league.x / league.n, 9) >= SPOT_LEAGUE_GAP


# /counters: in 60%+ of the rounds on its agent, over 2+ maps, and well above the league's share
def is_strong(spot: Spot) -> bool:
    return (
        qualifies(spot.rounds, MIN_ROUNDS, SPOT_SHARE)
        and spot.maps.x >= MIN_GAMES
        and _above_league(spot.rounds, spot.league)
    )


# /matchup: the 3 most used defence spots with 8+ rounds, one per cell and ability
def counter_spots(located: list[tuple[Spot, Point]]) -> list[tuple[Spot, Point]]:
    found = [(s, at) for s, at in located if s.side == Side.defender and s.rounds.n >= THIN]
    found.sort(key=lambda p: (-p[0].rounds.x, p[0].cell, p[0].ability))
    seen: set[tuple[int, str]] = set()
    out = []
    for s, at in found:
        if (s.cell, s.ability) not in seen:
            seen.add((s.cell, s.ability))
            out.append((s, at))
    return out[:COUNTERS]


# /sheet: the 3 busiest setups
def defaults(spots: list[Spot]) -> list[Spot]:
    found = [s for s in spots if is_setup(s.early.x, s.early.n)]
    return sorted(found, key=lambda s: (-s.rounds.x, s.side, s.cell, s.ability))[:DEFAULTS]
