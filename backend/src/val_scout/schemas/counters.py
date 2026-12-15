from pydantic import Field

from val_scout.schemas.common import Suggestion
from val_scout.schemas.matchup import Counter
from val_scout.schemas.scope import Scoped


class SuggestionsOut(Scoped):
    """Counter suggestions for a team in a window, composed from its stored answers."""

    suggestions: list[Suggestion] = Field(
        description="Strongest share first (ties by rule, map, subject); empty when no habit "
        "clears its threshold and its floor."
    )
    counters: list[Counter] = Field(
        default=[],
        description="The spot counters, the same rows as `/matchup` `counters` and `/sheet`: per "
        "map the team's 3 most used defense spots with n >= 8; with `opponent`, the abilities "
        "it cast near each one (`clear_with`), else `clear_with` is empty.",
    )


class FlagsOut(Scoped):
    """The team's habits that cleared the one flag threshold in the window."""

    suggestions: list[Suggestion] = Field(
        description="Strongest share first (ties by rule, map, subject): the Operator held on a "
        "side or by one agent in 30%+ of 8+ rounds, a spot, a map banned first. Each carries "
        "its x/n and the evidence of its own held-out test; empty when nothing clears it."
    )
