from pydantic import Field

from val_scout.core.evidence import Rate
from val_scout.schemas.base import Out
from val_scout.schemas.enums import HabitKey, OutlineLabel


class HabitNote(Out):
    """What the repeat test showed for one habit (docs/decisions.md, section 5)."""

    key: HabitKey = Field(description="The habit, as in /habits.")
    repeats: bool = Field(
        description="True: a team's earlier games predict its later ones; false: history only."
    )
    maps: int = Field(
        description="Valid maps in the whole dataset the test ran on (a research value fixed when "
        "the test ran, not a count in the requested window)."
    )
    teams: int | None = Field(
        description="Teams in the test (research value); null when it was not recorded."
    )
    correlation_low: float | None = Field(
        description="Rank correlation of team values, earlier against later games: the lowest "
        "measured; null when the test was not a correlation."
    )
    correlation_high: float | None = Field(
        description="The highest measured; equal to the low when one test ran."
    )


class BuyLeague(Out):
    """The Operator across every team, all kept maps."""

    held: Rate = Field(description="x = rounds with an Operator held; n = rounds.")
    won_with: Rate = Field(description="x = rounds won; n = rounds with an Operator held.")
    won_without: Rate = Field(description="x = rounds won; n = rounds without one.")


class ReferenceOut(Out):
    """League-wide reference: the habit tests, the Operator league figure, the outline labels."""

    habit_notes: list[HabitNote] = Field(description="One per habit key.")
    buy_league: BuyLeague = Field(description="The league figure behind the Operator answers.")
    outline_labels: list[OutlineLabel] = Field(
        description="The label codes of /api/maps/{map_name}/outline; the client words them."
    )
