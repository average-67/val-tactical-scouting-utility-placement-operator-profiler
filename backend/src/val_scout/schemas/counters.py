from pydantic import Field

from val_scout.core.evidence import Rate
from val_scout.schemas.base import Out
from val_scout.schemas.common import Scoped
from val_scout.schemas.enums import CounterRule, Side


class Suggestion(Out):
    """One counter suggestion: a strong habit of the team, the evidence and the rule that fired."""

    rule: CounterRule = Field(description="The rule that fired.")
    side: Side | None = Field(description="The side the habit is on; null when it has none.")
    map: str | None = Field(description="The map it was seen on; null for all maps.")
    subject: str | None = Field(
        description="What the habit is about: the agent (operator_agent), the ability (spot), the "
        "map (first_ban) or the buy (eco_threat); null for operator_hold."
    )
    evidence: Rate = Field(description="x/n of the unit given: the habit's own sample.")
    threshold: float = Field(description="The share (0 to 1) the habit had to reach for the rule.")


class SuggestionsOut(Scoped):
    """Counter suggestions for a team in a window, composed from its stored answers."""

    window: str = Field(description="The window the answers were read in.")
    suggestions: list[Suggestion] = Field(
        description="Strongest share first (ties by rule, map, subject); empty when no habit "
        "clears its threshold and the floor."
    )
