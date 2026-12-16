from pydantic import Field

from val_scout.core.evidence import Evidence, Rate
from val_scout.schemas.base import Out
from val_scout.schemas.enums import (
    CheckKey,
    EvalKind,
    HabitKey,
    HabitStrength,
    HabitTest,
    LeagueWeapon,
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
    hit: Rate | None = Field(
        default=None,
        description="share_gain only: x = later units where the team's earlier favourite "
        "returned; n = later units, every team in the test; null for the other tests (the site "
        "reads: rounds whose likeliest site was planted).",
    )
    league: Rate | None = Field(
        default=None,
        description="share_gain only: x = baseline units where the baseline's favourite "
        "returned; n = baseline units (the team's later units, except spots: other teams' maps "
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


class TestNote(RepeatNote):
    """A repeat test by key: what `test` in the answers names."""

    key: CheckKey = Field(
        description="What `test` fields in the answers name: habit.<habit>[.<side>], spots_own, "
        "spots_standard, first_ban_in_event."
    )
    evidence: Evidence = Field(
        description="repeats: the interval is above 0; history: it is not; untested: too few "
        "teams to test."
    )
    strength: HabitStrength = Field(
        description="From the value and the cutoffs: rank correlation strong 0.50+, moderate "
        "0.30+, weak 0.10+; share gain 0.20+, 0.10+, 0.03+; Brier skill weak 0.01+, moderate "
        "0.05+. none when the interval reaches 0 or the value is under the weak cutoff."
    )


class VetoScoreNote(Out):
    """Hits of the veto plan on the series after the history it was built from."""

    step: VetoAction = Field(description="ban: a team's first ban; pick: one of its picks.")
    series: int = Field(description="Series in the count: the unit the intervals resample.")
    steps: int = Field(description="n: steps scored, two teams per series, the decider once.")
    hits: int = Field(description="x: steps where the named map is the one that was played.")
    low: float | None = Field(
        description="95% interval of x/n, low end; null under 10 series or nothing predicted."
    )
    high: float | None = Field(description="95% interval of x/n, high end.")
    league_hits: int = Field(description="x of the league's most common map, on the same steps.")
    gain: float | None = Field(description="x/n minus the league's x/n; null: nothing predicted.")
    gain_low: float | None = Field(description="95% interval of the gain, low end.")
    gain_high: float | None = Field(description="95% interval of the gain, high end.")


class VetoVerdictNote(VetoScoreNote):
    """The plan as a coach sees it, grouped by the verdict code of each step."""

    verdict: VetoVerdict = Field(description="habit, history, or too_few (no map named).")


class VetoWindowNote(VetoScoreNote):
    """One history window on the steps where the meta window named a map."""

    window: VetoWindow = Field(description="The earlier series the plan was built from.")
    over_all: float | None = Field(
        description="x/n minus the all-history window's x/n on the same steps."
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

    key: CheckKey = Field(description="The test key a `test` value names.")
    label: str = Field(description="What the test counts, in words, for the evaluation report.")
    evidence: Evidence = Field(
        description="repeats: the interval is above 0 and passes the Benjamini-Hochberg cut over "
        "the tests of its family; history: it does not; untested: nothing to test."
    )


class ReplayRecord(Out):
    """One scored step of the veto plan, kept for the replay. Never part of /api/reference."""

    key: str = Field(description="The series, `date-team-team`.")
    team: str = Field(description="The slug of the plan's team, the one with the lower ID.")
    opponent: str = Field(description="The slug of the other team.")
    step: int = Field(description="Place among the plan's steps, from 1.")
    who: VetoWho = Field(description="The acting side relative to `team`.")
    action: VetoAction = Field(description="ban, pick or decider.")
    shown: str | None = Field(description="The map the plan named; null when it named none.")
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
    follow_up: RepeatNote = Field(
        description="A player's rate of casts followed up by a teammate's kill within 5 seconds "
        "and 20 m, per ability, forecast by event from the games before it (unit: player x "
        "ability, in `teams`; casts)."
    )
    site_read: RepeatNote = Field(
        description="The served site read: a team's earlier site split in the time window and "
        "area where its attackers stood, shrunk towards the league's split in that cell, against "
        "the league's split in the cell, forecast by event from the games before it (hit and "
        "league: rounds whose likeliest site was the one planted)."
    )
    site_read_plain: RepeatNote = Field(
        description="The same served read against the team's own earlier site split over the "
        "map, whatever its attackers did."
    )
    site_read_league: RepeatNote = Field(
        description="The league's split in the cell against the league's split over the map: what "
        "knowing where the attackers stand adds, for any team."
    )
    operator_curve: list[Rate] = Field(
        description="The league's defense rounds with an Operator holder forward, in the four "
        "windows of /maps/operator (0-20, 20-40, 40-60, 60-100 s), every map, all window: the "
        "curve served as `league` there, recounted."
    )
    agent_pool: RepeatNote = Field(
        description="A player's next agent from his last 20 maps ranked on the map, against his "
        "most played agent over all earlier maps (unit maps), rolling by event."
    )


class EvalBase(Out):
    """The fields every held-out test row has, the same names in both apps."""

    kind: EvalKind = Field(description="What the test counts; the row's `key` names the test.")
    hit: Rate = Field(
        description="x = later units the team's earlier habit named right; n = units."
    )
    league: Rate | None = Field(
        description="x = units the league's plain pick named right, in the same unit; null where "
        "there is no plain comparison."
    )
    gain: float | None = Field(description="hit x/n minus league x/n; null: nothing to test.")
    gain_low: float | None = Field(description="95% interval of the gain, low end (bootstrap).")
    gain_high: float | None = Field(description="95% interval of the gain, high end.")
    evidence: Evidence = Field(
        description="repeats when the gain's 95% interval is above 0: only then the habit beat "
        "the league; history when the interval touches 0; untested: there is no interval."
    )


class EvalRow(EvalBase):
    """One held-out test with counts: how often the team's earlier habit named what came next.

    Kinds: veto_first_ban, veto_pick, veto_decider: the veto plan's step from the meta window, on
    the later series (unit steps); first_ban_in_event: the team's earlier first ban within one
    event (unit series); comp: the earlier top comp on the map (unit maps); spots_own: utility
    spots in 4+ maps and 80%+ of them; spots_standard: spots in under 40% of maps (unit maps, with
    the agent on the map and side). `league` is the plain pick on the team's own later units, so
    its n equals hit's n; for the spots, other teams' maps with the agent on the map and side."""

    key: CheckKey = Field(
        description="The test key a `test` value names: the kind, `habit.comp` for comp."
    )


class BuyLeague(Out):
    """A weapon (the Operator in `buy_league`) across every team, all kept maps."""

    held: Rate = Field(description="x = rounds with it held; n = rounds.")
    won_with: Rate = Field(description="x = rounds won; n = rounds with it held.")
    won_without: Rate = Field(description="x = rounds won; n = rounds without it.")


class WeaponLeague(BuyLeague):
    """One weapon across every team, all kept maps: rounds won with it held, descriptive only."""

    weapon: LeagueWeapon = Field(description="The weapon, held by a player at the end of the buy.")


class ReferenceOut(Out):
    """League-wide reference: the habit tests, the Operator league figure."""

    tests: list[TestNote] = Field(
        description="One per habit key and tested side, then the spot tests and the first ban "
        "within one event, computed by `val-scout evaluate`; `key` is the value of a `test` field."
    )
    evaluation: list[EvalRow] = Field(
        default=[],
        description="The held-out tests with counts (docs/evaluation.md), team x/n beside the "
        "league's (on the same units except the spot tests); a kind without counts is left out.",
    )
    win_bands: list[WinBand] = Field(
        default=[],
        description="The map win chance by band: how often a team in the band won (x/n maps), "
        "latest season; `bin` of a win chance is the band.",
    )
    buy_league: BuyLeague = Field(description="The league figure behind the Operator answers.")
    weapon_league: list[WeaponLeague] = Field(
        description="Per weapon: team-rounds with it held at the end of the buy phase, and the "
        "rounds won with it held and without it (x/n team-rounds). Descriptive: a weapon is held "
        "on richer buys, so the difference is not the weapon's effect."
    )
