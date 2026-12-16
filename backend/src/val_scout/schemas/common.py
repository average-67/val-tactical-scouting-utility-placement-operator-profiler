from typing import TYPE_CHECKING, Any

from pydantic import AliasChoices, Field

from val_scout.core.evidence import Claimed, Rate
from val_scout.schemas.enums import CounterRule, Side, SuggestionAction

if TYPE_CHECKING:
    from val_scout.schemas.enums import Unit

RANGE = "; low/high = 95% Wilson range; thin when n < 8"


def rated(text: str) -> str:
    return text + RANGE


def example(x: int, n: int, unit: Unit) -> dict:
    return Rate(x=x, n=n, unit=unit).model_dump()


def key(name: str, column: str, description: str) -> Any:  # noqa: ANN401 (a pydantic Field)
    return Field(validation_alias=AliasChoices(name, column), description=description)


class Suggestion(Claimed):
    """One ranked suggestion row: its subject, what to do, the team's count against the league."""

    subject: str | None = Field(
        description="What the suggestion is about: a map (first_ban, a veto row), an agent "
        "(operator_agent) or an ability (spot); null for operator_hold."
    )
    action: SuggestionAction = Field(description="What it says to do about the subject.")
    rate: Rate = Field(description="x/n of the unit given: the team's own count behind it.")
    league: Rate | None = Field(
        default=None,
        description="The same count over every other team in the window, in the same unit; null "
        "where no league figure is stored for it.",
    )
    map: str | None = Field(default=None, description="The map it was seen on; null for all maps.")
    side: Side | None = Field(
        default=None, description="The side the habit is on; null when it has none."
    )
    why: CounterRule | None = Field(
        default=None, description="The rule that fired; null for a plain veto row."
    )
