from typing import Any

from pydantic import AliasChoices, Field

from val_scout.core.numbers.evidence import Share
from val_scout.schemas.base import Out
from val_scout.schemas.enums import CounterRule, Side, SuggestionAction


def key(name: str, column: str, description: str) -> Any:  # noqa: ANN401 (a pydantic Field)
    return Field(validation_alias=AliasChoices(name, column), description=description)


class Suggestion(Out):
    """One ranked suggestion row: its subject, what to do, the team's count against the league."""

    subject: str | None = Field(
        description="What the suggestion is about: a map (first_ban, a veto row), an agent "
        "(operator_agent) or an ability (spot); null for operator_hold."
    )
    action: SuggestionAction = Field(description="What it says to do about the subject.")
    rate: Share = Field(description="The team's own count behind it: series or rounds.")
    league: Share | None = Field(
        default=None,
        description="The same count over the window's games the team did not play; null "
        "where there is no league figure for it.",
    )
    map: str | None = Field(default=None, description="The map it was seen on; null for all maps.")
    side: Side | None = Field(
        default=None, description="The side the habit is on; null when it has none."
    )
    why: CounterRule | None = Field(
        default=None, description="The rule that fired; null for a plain veto row."
    )


class GameRef(Out):
    """One game of a team, named by what a coach can read, never by an ID."""

    date: str = Field(description="Date of the map, YYYY-MM-DD; empty when unknown.")
    opponent: str = Field(description="The opponent's team slug.")
    game_number: int = Field(
        description="Place of the map in its series, 1-5; 0 when the data has none."
    )


class LastTime(Out):
    """The team's last time on a map before the one asked about."""

    days: int = Field(description="Days since.")
    won: bool | None = Field(description="Whether the team won it; null when unknown.")
    recent: bool = Field(description="True when it was at most 21 days before.")
