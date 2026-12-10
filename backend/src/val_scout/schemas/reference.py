from pydantic import Field

from val_scout.core.evidence import Rate
from val_scout.schemas.base import Out
from val_scout.schemas.enums import HabitKey, HabitTest, OutlineLabel, Side


class RepeatNote(Out):
    """A repeat test: each team's maps in date order, earlier half against the later half."""

    test: HabitTest = Field(
        description="correlation: rank correlation of team values across teams; brier_skill: "
        "the team's earlier rate against the league's as a forecast; share_gain: the share of "
        "later units the team's earlier favourite returns in, minus the baseline's share."
    )
    maps: int = Field(description="Maps of the teams in the test, the whole kept data.")
    teams: int = Field(description="Teams in the test.")
    value: float | None = Field(
        description="The statistic; above 0: earlier games forecast later ones. Null: too few "
        "teams to test."
    )
    low: float | None = Field(
        description="95% interval of the value, low end, from a bootstrap over teams."
    )
    high: float | None = Field(description="95% interval of the value, high end.")
    baseline: float | None = Field(
        description="share_gain only: the baseline's share of later units (the value is the gain "
        "over it); null for the other tests."
    )


class HabitNote(RepeatNote):
    """What the repeat test showed for one habit (docs/evaluation.md)."""

    key: HabitKey = Field(description="The habit, as in /habits.")
    side: Side | None = Field(
        default=None, description="The side the test ran on; null when the sides were pooled."
    )
    repeats: bool = Field(
        description="True: a team's earlier games predict its later ones; false: history only."
    )


class Evaluation(Out):
    """Every repeat test, as `val-scout evaluate` caches it beside the build database."""

    habit_notes: list[HabitNote] = Field(description="The habit tests.")
    spots_own: RepeatNote = Field(description="Utility spots in 4+ maps and 80%+ of them.")
    spots_standard: RepeatNote = Field(description="Utility spots in under 40% of maps.")
    first_ban: RepeatNote = Field(description="The first map ban within one event, by series.")


class BuyLeague(Out):
    """The Operator across every team, all kept maps."""

    held: Rate = Field(description="x = rounds with an Operator held; n = rounds.")
    won_with: Rate = Field(description="x = rounds won; n = rounds with an Operator held.")
    won_without: Rate = Field(description="x = rounds won; n = rounds without one.")


class ReferenceOut(Out):
    """League-wide reference: the habit tests, the Operator league figure, the outline labels."""

    habit_notes: list[HabitNote] = Field(
        description="One per habit key and tested side, computed by `val-scout evaluate`."
    )
    buy_league: BuyLeague = Field(description="The league figure behind the Operator answers.")
    outline_labels: list[OutlineLabel] = Field(
        description="The label codes of /api/maps/{map_name}/outline; the client words them."
    )
