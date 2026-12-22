from pydantic import Field

from val_scout.core.evidence import Evidence, Share
from val_scout.schemas.base import Out
from val_scout.schemas.enums import (
    HabitKey,
    HabitTest,
    Side,
    VetoAction,
    VetoVerdict,
    VetoWho,
    VetoWindow,
)
from val_scout.schemas.rating import WinBand


class RepeatNote(Out):
    """A repeat test: each team's maps in date order, earlier half against the later half."""

    statistic: HabitTest = Field(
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
    p: float | None = Field(
        default=None, description="Two-sided bootstrap p-value of the value against 0, where set."
    )
    hit: Share | None = Field(
        default=None,
        description="share_gain only: count = later units where the team's earlier favourite "
        "returned; total = later units, every team in the test; null for the other tests (the site "
        "reads: rounds whose likeliest site was planted).",
    )
    league: Share | None = Field(
        default=None,
        description="share_gain only: count = baseline units where the baseline's favourite "
        "returned; total = baseline units (the team's later units, except spots: other teams' maps "
        "with the agent on the map and side); null for the other tests.",
    )


class HabitNote(RepeatNote):
    """What the repeat test showed for one habit (docs/evaluation.md)."""

    key: HabitKey = Field(description="The habit, as in /habits.")
    side: Side | None = Field(
        default=None, description="The side the test ran on; null when the sides were pooled."
    )
    evidence: Evidence = Field(
        description="repeats: a team's earlier games predict its later ones; history: they do not."
    )


class VetoScoreNote(Out):
    """Hits of the veto plan on the series after the history it was built from."""

    step: VetoAction = Field(description="ban: a team's first ban; pick: one of its picks.")
    series: int = Field(description="Series in the count: the unit the intervals resample.")
    steps: int = Field(description="n: steps scored, two teams per series, the decider once.")
    hits: int = Field(description="x: steps where the named map is the one that was played.")
    low: float | None = Field(
        description="95% interval of count/total, low end; null under 10 series or nothing "
        "predicted."
    )
    high: float | None = Field(description="95% interval of count/total, high end.")
    league_hits: int = Field(description="x of the league's most common map, on the same steps.")
    gain: float | None = Field(
        description="count/total minus the league's count/total; null: nothing predicted."
    )
    gain_low: float | None = Field(description="95% interval of the gain, low end.")
    gain_high: float | None = Field(description="95% interval of the gain, high end.")


class VetoVerdictNote(VetoScoreNote):
    """The plan as a coach sees it, grouped by the verdict code of each step."""

    verdict: VetoVerdict = Field(description="habit, history, or too_few (no map named).")


class VetoWindowNote(VetoScoreNote):
    """One history window on the steps where the meta window named a map."""

    window: VetoWindow = Field(description="The earlier series the plan was built from.")
    over_all: float | None = Field(
        description="count/total minus the all-history window's count/total on the same steps."
    )
    over_all_low: float | None = Field(description="95% interval of that, low end.")
    over_all_high: float | None = Field(description="95% interval of that, high end.")


class VetoHoldoutNote(Out):
    """The veto plan held out in time: every series forecast from earlier series only."""

    vetoed_series: int = Field(description="Series with recorded veto steps.")
    scored_series: int = Field(description="Of those, series with at least one scored step.")
    by_verdict: list[VetoVerdictNote] = Field(description="The plan as shown, per verdict code.")
    by_window: list[VetoWindowNote] = Field(description="Meta window, season and all history.")


class FeatureNote(RepeatNote):
    """A held-out test of one served feature; `key` is what its `test` fields name."""

    key: str = Field(
        description="The test: an accuracy `kind`, or `habit.<habit>` for a habit test."
    )
    label: str = Field(description="What the test counts, in words, for the evaluation report.")
    evidence: Evidence = Field(
        description="repeats: the interval is above 0 and passes the Benjamini-Hochberg cut over "
        "the tests of its family; history: it does not; untested: nothing to test."
    )


class ReplayRecord(Out):
    """A step called with the real steps before it known, for the replay. Not in the API."""

    key: str = Field(description="The series, `date-team-team`.")
    team: str = Field(description="The slug of the plan's team, the one with the lower ID.")
    opponent: str = Field(description="The slug of the other team.")
    step: int = Field(description="Place among the plan's steps, from 1.")
    who: VetoWho = Field(description="The acting side relative to `team`.")
    action: VetoAction = Field(description="ban, pick or decider.")
    shown: str | None = Field(description="The map called; null when no open map had a count.")
    played: list[str] = Field(description="The maps played in the slot.")
    verdict: VetoVerdict = Field(description="habit, history or too_few.")


class Evaluation(Out):
    """Every repeat test, as `val-scout evaluate` caches it beside the build database."""

    features: list[FeatureNote] = Field(
        default=[], description="The held-out tests of the features added after the habit tests."
    )
    win_bands: list[WinBand] = Field(
        default=[], description="Per band of the map win chance, how often a team in it won."
    )
    replay: list[ReplayRecord] = Field(
        default=[], description="Every scored veto step with the plan's map, for /replay."
    )

    habit_notes: list[HabitNote] = Field(description="The habit tests.")
    spots_own: RepeatNote = Field(description="Utility spots in 4+ maps and 80%+ of them.")
    spots_standard: RepeatNote = Field(description="Utility spots in under 40% of maps.")
    spots_player: RepeatNote = Field(
        description="The served player tier: a setup habit cast by one named player, forecast by "
        "event from the games before it, in the later maps of the player on the agent."
    )
    spots_player_placeable: RepeatNote = Field(
        description="The same for a placeable on defense (trapwire, wall and the rest)."
    )
    first_ban: RepeatNote = Field(description="The first map ban within one event, by series.")
    veto_holdout: VetoHoldoutNote = Field(description="The veto plan against later series.")
    operator_curve: list[Share] = Field(
        description="The league's defense rounds with an Operator holder forward, in the four "
        "windows of /maps/operator (0-20, 20-40, 40-60, 60-100 s), every map, all window: the "
        "curve served as `league` there, recounted."
    )
    agent_pool: RepeatNote = Field(
        description="A player's next agent from his last 20 maps ranked on the map, against his "
        "most played agent over all earlier maps (unit maps), rolling by event."
    )
