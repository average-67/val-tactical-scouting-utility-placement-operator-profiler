from dataclasses import dataclass
from typing import TYPE_CHECKING

from val_scout.core.evidence import Evidence
from val_scout.core.rules import (
    FIRST_BAN_EVENT_TEST,
    FLAG_AGENT_TEST,
    FLAG_HOLD_TEST,
    PROTECT_BEST_TEST,
    PROTECT_PLAYED_TEST,
)
from val_scout.schemas.enums import CounterRule

if TYPE_CHECKING:
    from collections.abc import Callable, Mapping

    from val_scout.core.evidence import Rate

type Claim = tuple[Evidence, str | None]

# One flag threshold for the Operator rules: a share of 30%+ over 8+ rounds. Both are held out by
# event in `val-scout evaluate` (flag_operator_hold, flag_operator_agent); the evidence of each
# flag is what that test shows.
FLAG_SHARE = 0.3
OPERATOR_HOLD_SHARE = FLAG_SHARE
OPERATOR_AGENT_SHARE = FLAG_SHARE
SPOT_SHARE = 0.6
FIRST_BAN_SHARE = 0.5
MIN_ROUNDS = 8  # rounds: a share over fewer is a lead, not a pattern
MIN_SERIES = 4
SPOT_LEAGUE_GAP = (
    0.10  # points above the league's share of the same spot: a habit, not what every team does
)


def qualifies(sample: Rate, minimum: int, threshold: float) -> bool:
    return sample.n >= minimum and sample.x / sample.n >= threshold


@dataclass(frozen=True, slots=True)
class Claims:
    rules: Mapping[CounterRule, Claim]
    first_ban_in_event: Claim

    @classmethod
    def of(cls, evidence_of: Callable[[str], Evidence]) -> Claims:
        def tested(key: str) -> Claim:
            return evidence_of(key), key

        return cls(
            {
                CounterRule.first_ban: (Evidence.history, None),
                CounterRule.operator_hold: tested(FLAG_HOLD_TEST),
                CounterRule.operator_agent: tested(FLAG_AGENT_TEST),
                CounterRule.spot: (Evidence.history, None),
                CounterRule.best_win_rate: tested(PROTECT_BEST_TEST),
                CounterRule.most_played: tested(PROTECT_PLAYED_TEST),
            },
            tested(FIRST_BAN_EVENT_TEST),
        )


UNTESTED = Claims.of(lambda _: Evidence.untested)
