from pydantic import Field

from val_scout.core.numbers.evidence import Share
from val_scout.schemas.base import Out
from val_scout.schemas.enums import (
    AccuracyKind,
    AccuracyResult,
    AccuracyUse,
    HabitKey,
    SampleUnit,
    Side,
)


class AccuracyRow(Out):
    """How often one thing the app shows came true on games its rule never saw."""

    kind: AccuracyKind = Field(
        description="The call. A flag with the same `kind` in /api/teams/{team}/flags is this call."
    )
    ours: Share | None = Field(
        description="count = times it came true; total = times it was tried. For `use` check: "
        "count = records equal to GRID's own totals, total = records compared. null when no count "
        "was made (too_few_games, or a test that is not a hit count)."
    )
    guess: Share | None = Field(
        description="The same question answered by a plain guess (the league's favourites, what "
        "all teams do, the team's last games). Its total can differ from `ours` when the two arms "
        "are different games; null for a check and when `ours` is null."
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
        description="True for a call whose test passed (`result` holds_up): ours beat the guess. "
        "Always false for history and check rows."
    )
    result: AccuracyResult = Field(
        description="holds_up: the call is a flag; record_only: tested, does not tell the next "
        "game; too_few_games: too few games to test."
    )
    use: AccuracyUse = Field(
        description="call: the app says it about the next game; history: the app shows it only as "
        "what happened, and the test says it does not tell the next game; check: a record "
        "compared with GRID's own totals."
    )
    strong_teams: bool = Field(
        description="True when the call beats what all teams do, but not what a call from the "
        "team's share of rounds won does: mostly because strong teams do it."
    )
    in_three: Share | None = Field(
        default=None,
        description="Veto rows only: count = steps where one of the three maps named was played; "
        "`ours` counts the first name alone. total = the same steps.",
    )
    guess_in_three: Share | None = Field(
        default=None,
        description="Veto rows only: the same for the three maps all teams named most.",
    )


class AccuracyHabit(Out):
    """Whether a team's earlier habit of one kind came back in its later games."""

    habit: HabitKey = Field(description="The habit, as in /habits.")
    side: Side | None = Field(description="The side the test ran on; null when sides were pooled.")
    result: AccuracyResult = Field(description="As in `rows`.")
    ours: Share | None = Field(
        description="count = rounds that went the way the team was called (above or below all "
        "teams); total = the rounds (comp: maps; trade: deaths; utility_5: casts)."
    )
    guess: Share | None = Field(
        description="The same rounds, from what all teams on those maps and sides do."
    )
    use: AccuracyUse = Field(description="As in `rows`.")
    strong_teams: bool = Field(description="As in `rows`.")


class AgentsByLast(Out):
    """How often a player's agent was called, by the team's last time on the map."""

    recent: bool = Field(description="As in `LastTime`: at most 21 days before.")
    won: bool = Field(description="Whether the team won that map.")
    first: Share = Field(description="count = agents our first name got; total = agents called.")
    two: Share = Field(description="count = agents among our first two names; the same total.")


class AccuracyOut(Out):
    """How each call did on games its rule never saw, and what it shows only as history."""

    rows: list[AccuracyRow] = Field(
        description="One per tested item, fixed order: the calls, then the history items and "
        "the record checks."
    )
    agents_by_last: list[AgentsByLast] = Field(
        default=[],
        description="The agents of `next_agent` on the same later maps, every player counted, new "
        "ones too, split by the team's last time on the map.",
    )
    habits: list[AccuracyHabit] = Field(description="One per habit and tested side.")
