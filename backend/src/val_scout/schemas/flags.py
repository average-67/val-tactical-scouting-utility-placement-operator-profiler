from pydantic import Field

from val_scout.core.evidence import Share
from val_scout.schemas.base import Out
from val_scout.schemas.enums import AccuracyKind, Side
from val_scout.schemas.matchup import Counter
from val_scout.schemas.window import Windowed


class Flag(Out):
    """A call about one team that passed a held-out test: its numbers, the league's beside them."""

    kind: AccuracyKind = Field(description="The call; the `kind` of its row in /api/accuracy.")
    subject: str | None = Field(
        description="What the flag is about: a map (first_ban_in_event, protect_*), an agent "
        "(operator_agent) or the Operator itself (operator_hold)."
    )
    side: Side | None = Field(
        description="The side the habit is on (operator_hold); null when it has none."
    )
    count: int = Field(description="The team's count behind it: rounds or series.")
    total: int = Field(description="Rounds or series it was counted over: the sample size.")
    league: Share | None = Field(
        description="The same count over the window's games the team did not play; null where no "
        "league figure is stored for it. protect_*: count = first bans of the map, total = every "
        "first ban, both teams', in those series."
    )
    value: float | None = Field(
        description="A measure's team mean; null for a count (every call of this app is a count)."
    )
    league_value: float | None = Field(
        description="The league's mean of the same measure; null for a count."
    )


class FlagsOut(Windowed):
    """The team's tested calls that held up, in the window."""

    flags: list[Flag] = Field(
        description="Largest share first (ties by kind, side, subject): the Operator held on a "
        "side or by one agent in 30%+ of 8+ rounds, a map banned first in 50%+ of 4+ series "
        "(an event window), the map the opponents' first ban takes. Only calls whose accuracy "
        "row holds up; empty when nothing clears it."
    )


class FlagCountersOut(FlagsOut):
    """Flags plus the spot counters of the team."""

    counters: list[Counter] = Field(
        default=[],
        description="The spot counters, the same rows as `/matchup` `counters` and `/sheet`: per "
        "map the team's 3 most used defense spots with n >= 8; with `opponent`, the abilities "
        "it cast near each one (`clear_with`), else `clear_with` is empty.",
    )
