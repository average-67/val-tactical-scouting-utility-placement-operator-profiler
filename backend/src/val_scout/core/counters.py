from typing import TYPE_CHECKING

from val_scout.core.floor import MIN_CELL

if TYPE_CHECKING:
    from val_scout.core.evidence import Rate

# held out over 2025-26 events (research archive): at 20% the hold rule fires for 14 of 16 teams
# that held it, at 40% for 2 of 60; the agent rule at 40% adds +0.31 [+0.12, +0.52] over the league
OPERATOR_HOLD_SHARE = 0.2
OPERATOR_AGENT_SHARE = 0.4
SPOT_SHARE = 0.6
FIRST_BAN_SHARE = 0.5
MIN_ROUNDS = MIN_CELL
MIN_SERIES = 4
SPOT_LEAGUE_GAP = (
    0.10  # points above the league's share of the same spot: a habit, not what every team does
)


def qualifies(sample: Rate, minimum: int, threshold: float) -> bool:
    return not sample.hidden and sample.n >= minimum and sample.x / sample.n >= threshold
