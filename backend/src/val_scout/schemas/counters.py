from pydantic import Field

from val_scout.core.evidence import Claimed, Rate
from val_scout.schemas.enums import FlagRule, Side
from val_scout.schemas.matchup import Counter
from val_scout.schemas.scope import Scoped


class Flag(Claimed):
    """One habit of the team that cleared its threshold: its own line."""

    subject: str = Field(
        description="What the flag is about: a map (first_ban), an agent (operator_agent), an "
        "ability (spot) or the Operator itself (operator_hold)."
    )
    why: FlagRule = Field(description="The rule that fired.")
    rate: Rate = Field(description="x/n of the unit given: the team's own count behind it.")
    league: Rate | None = Field(
        default=None,
        description="The same count over every other team in the window, in the same unit; null "
        "where no league figure is stored for it.",
    )
    threshold: float = Field(
        description="The share of `rate.n` (0 to 1) the habit had to reach: 0.3 for the Operator "
        "rules, 0.5 for a first ban, 0.6 for a spot."
    )
    map: str | None = Field(default=None, description="The map it was seen on; null for all maps.")
    side: Side | None = Field(
        default=None, description="The side the habit is on; null when it has none."
    )


class FlagsOut(Scoped):
    """The team's habits that cleared their flag threshold in the window."""

    flags: list[Flag] = Field(
        description="Largest share first (ties by rule, map, subject): the Operator held on a "
        "side or by one agent in 30%+ of 8+ rounds, a spot, a map banned first. Each carries "
        "its x/n and the evidence of its own held-out test; empty when nothing clears it."
    )


class FlagCountersOut(FlagsOut):
    """Flags plus the spot counters of the team."""

    counters: list[Counter] = Field(
        default=[],
        description="The spot counters, the same rows as `/matchup` `counters` and `/sheet`: per "
        "map the team's 3 most used defense spots with n >= 8; with `opponent`, the abilities "
        "it cast near each one (`clear_with`), else `clear_with` is empty.",
    )
