from pydantic import Field

from val_scout.core.numbers.evidence import Share
from val_scout.schemas.base import Out
from val_scout.schemas.enums import (
    AccuracyKind,
    AccuracyResult,
    HabitKey,
    HistoryKind,
    SampleUnit,
    Side,
)


class AccuracyRow(Out):
    """How often one call the app makes came true on games its rule never saw."""

    kind: AccuracyKind = Field(
        description="The call. A flag with the same `kind` in /api/teams/{team}/flags is this call."
    )
    ours: Share | None = Field(
        description="count = times the call came true; total = times it was tried; null when no "
        "count was made (too_few_games, or a test that is not a hit count)."
    )
    guess: Share | None = Field(
        description="The same tries answered by a plain guess (the league's favourites, a coin, "
        "the team's last games): equal total to `ours`; null when `ours` is null."
    )
    sample: int | None = Field(
        description="How many the test scored when `ours` carries no count, in `sample_unit`; null "
        "when `ours` has the count or the sample was not recorded."
    )
    sample_unit: SampleUnit | None = Field(
        description="What `sample` counts: games (maps), else teams, else the held-out series; "
        "null with it."
    )
    better: bool = Field(
        description="True when the held-out test passed (`result` holds_up): ours beat the guess."
    )
    result: AccuracyResult = Field(
        description="holds_up: a flag in /flags; record_only: tested, does not predict the next "
        "games, shown as what happened; too_few_games: too few games to test."
    )
    in_three: Share | None = Field(
        default=None,
        description="Veto rows only: count = steps where one of the three maps named was played; "
        "`ours` counts the first name alone. total = the same steps.",
    )


class AccuracyHabit(Out):
    """Whether a team's earlier habit of one kind came back in its later games."""

    habit: HabitKey = Field(description="The habit, as in /habits.")
    side: Side | None = Field(description="The side the test ran on; null when sides were pooled.")
    result: AccuracyResult = Field(description="As in `rows`.")


class AgentsByLast(Out):
    """How often a player's agent was called, by the team's last time on the map."""

    recent: bool = Field(description="As in `LastTime`: at most 21 days before.")
    won: bool = Field(description="Whether the team won that map.")
    first: Share = Field(description="count = agents our first name got; total = agents called.")
    two: Share = Field(description="count = agents among our first two names; the same total.")


class AccuracyOut(Out):
    """How each call did on games its rule never saw, and what it shows only as a record."""

    rows: list[AccuracyRow] = Field(
        description="One per served call, fixed order: the tests `val-scout evaluate` runs, then "
        "the chance to win a round."
    )
    agents_by_last: list[AgentsByLast] = Field(
        default=[],
        description="The agents of `next_agent` on the same later maps, every player counted, new "
        "ones too, split by the team's last time on the map.",
    )
    habits: list[AccuracyHabit] = Field(description="One per habit and tested side.")
    history_only: list[HistoryKind] = Field(
        description="Served numbers shown as a record, never as a forecast, with no test."
    )
