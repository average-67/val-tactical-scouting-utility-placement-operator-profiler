from pydantic import Field

from val_scout.core.evidence import Claimed, Rate
from val_scout.schemas.enums import CounterRule, Side
from val_scout.schemas.matchup import Counter
from val_scout.schemas.scope import Scoped


class Suggestion(Claimed):
    """One counter suggestion: a strong habit of the team, the sample and the rule that fired."""

    rule: CounterRule = Field(description="The rule that fired.")
    side: Side | None = Field(description="The side the habit is on; null when it has none.")
    map: str | None = Field(description="The map it was seen on; null for all maps.")
    subject: str | None = Field(
        description="What the habit is about: the agent (operator_agent), the ability (spot), the "
        "map (first_ban); null for operator_hold."
    )
    sample: Rate = Field(description="x/n of the unit given: the habit's own sample.")
    threshold: float = Field(description="The share (0 to 1) the habit had to reach for the rule.")


class SuggestionsOut(Scoped):
    """Counter suggestions for a team in a window, composed from its stored answers."""

    suggestions: list[Suggestion] = Field(
        description="Strongest share first (ties by rule, map, subject); empty when no habit "
        "clears its threshold and the floor."
    )
    counters: list[Counter] = Field(
        default=[],
        description="The spot counters, the same rows as `/matchup` `counters` and `/sheet`: per "
        "map the team's 3 most used defense spots with n >= 8; with `opponent`, the abilities "
        "it cast near each one (`near`), else `near` is empty.",
    )
