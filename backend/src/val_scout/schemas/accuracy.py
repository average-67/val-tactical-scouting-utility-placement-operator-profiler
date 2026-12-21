from pydantic import Field

from val_scout.core.evidence import Share
from val_scout.schemas.base import Out
from val_scout.schemas.enums import AccuracyKind, AccuracyResult, HabitKey, HistoryKind, Side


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
    maps: int | None = Field(
        default=None,
        description="The maps in the test, when it counts maps (a rate test has no hit count); "
        "null when it counts tries or the sample was not recorded.",
    )
    teams: int | None = Field(
        default=None,
        description="The teams in the test, when it counts teams; null when it counts maps or "
        "tries, or the sample was not recorded.",
    )
    series: int | None = Field(
        default=None,
        description="The held-out series the test scored, for a research test whose maps and "
        "teams were not recorded; null when `maps` or `teams` is given or nothing was recorded.",
    )
    better: bool = Field(
        description="True when the held-out test passed (`result` holds_up): ours beat the guess."
    )
    result: AccuracyResult = Field(
        description="holds_up: a flag in /flags; record_only: tested, does not predict the next "
        "games, shown as what happened; too_few_games: too few games to test."
    )


class AccuracyHabit(Out):
    """Whether a team's earlier habit of one kind came back in its later games."""

    habit: HabitKey = Field(description="The habit, as in /habits.")
    side: Side | None = Field(description="The side the test ran on; null when sides were pooled.")
    result: AccuracyResult = Field(description="As in `rows`.")


class AccuracyOut(Out):
    """How each call did on games its rule never saw, and what it shows only as a record."""

    rows: list[AccuracyRow] = Field(
        description="One per served call, fixed order: the tests `val-scout evaluate` runs, then "
        "the research-only rows."
    )
    habits: list[AccuracyHabit] = Field(description="One per habit and tested side.")
    history_only: list[HistoryKind] = Field(
        description="Served numbers shown as a record, never as a forecast, with no test."
    )
