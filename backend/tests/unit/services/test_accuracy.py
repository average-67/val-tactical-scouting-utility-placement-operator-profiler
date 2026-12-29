import json

from val_scout.core import rules
from val_scout.core.evidence import Evidence, Share
from val_scout.export.leak.payload import payload
from val_scout.schemas.enums import (
    AccuracyKind,
    AccuracyResult,
    HabitKey,
    HabitTest,
    SampleUnit,
    VetoAction,
)
from val_scout.schemas.evaluation import (
    Evaluation,
    HabitNote,
    RepeatNote,
    VetoHoldoutNote,
    VetoScoreNote,
)
from val_scout.services import accuracy


def note(x: int, n: int, bx: int, low: float | None) -> RepeatNote:
    return RepeatNote(
        statistic=HabitTest.share_gain,
        maps=40,
        teams=10,
        value=x / n - bx / n,
        low=low,
        high=0.5,
        baseline=bx / n,
        hit=Share(count=x, total=n),
        league=Share(count=bx, total=n),
    )


def scored(step: VetoAction, hits: int, league: int, low: float) -> VetoScoreNote:
    return VetoScoreNote(
        step=step,
        series=30,
        steps=40,
        hits=hits,
        hits_in_two=hits + 2,
        hits_in_three=hits + 5,
        low=0.2,
        high=0.6,
        league_hits=league,
        gain=(hits - league) / 40,
        gain_low=low,
        gain_high=0.5,
    )


def evaluation() -> Evaluation:
    comp = HabitNote(
        key=HabitKey.comp, evidence=Evidence.repeats, **note(6, 10, 2, 0.1).model_dump()
    )
    plain = RepeatNote(
        statistic=HabitTest.correlation,
        maps=40,
        teams=10,
        value=0.4,
        low=0.2,
        high=0.6,
        baseline=None,
    )
    trade = HabitNote(key=HabitKey.trade, evidence=Evidence.repeats, **plain.model_dump())
    return Evaluation(
        habit_notes=[trade, comp],
        spots_own=note(8, 10, 5, 0.05),
        spots_standard=note(3, 10, 2, -0.02),
        first_ban=note(4, 8, 2, 0.01),
        agent_pool=note(34, 100, 25, 0.07),
        operator_curve=[],
        spots_player=note(33, 44, 22, 0.26),
        spots_player_placeable=note(11, 16, 8, 0.16),
        veto_holdout=VetoHoldoutNote(
            vetoed_series=30,
            scored_series=30,
            before=[scored(VetoAction.ban, 20, 5, 0.2), scored(VetoAction.pick, 9, 6, -0.01)],
            live=[scored(VetoAction.ban, 25, 5, 0.3)],  # the replay, not the plan
        ),
    )


# each test gives the team's count and the guess's on the same tries, and whether it held up
def test_rows_carry_both_counts_and_the_result() -> None:
    rows = {r.kind: r for r in accuracy.build(evaluation()).rows}
    ban = rows[AccuracyKind.veto_first_ban]
    assert (ban.ours, ban.guess) == (Share(count=20, total=40), Share(count=5, total=40))
    assert (ban.result, ban.better) == (AccuracyResult.holds_up, True)
    assert ban.in_three == Share(count=25, total=40)
    pick = rows[AccuracyKind.veto_pick]
    assert (pick.result, pick.better) == (AccuracyResult.record_only, False)
    # no decider was scored: the counts of the full data stand in
    assert rows[AccuracyKind.veto_decider] in accuracy.snapshot()
    comp = rows[AccuracyKind.comp]
    assert comp.in_three is None
    assert (comp.ours, comp.guess) == (Share(count=6, total=10), Share(count=2, total=10))
    assert rows[AccuracyKind.spots_standard].result == AccuracyResult.record_only
    pool = rows[AccuracyKind.agent_pool_last20_on_map]
    assert (pool.ours, pool.guess) == (Share(count=34, total=100), Share(count=25, total=100))
    assert rows[AccuracyKind.spots_player].better


# a test without counts keeps its row with no counts, never made-up ones
def test_a_test_without_counts_keeps_a_row_without_counts() -> None:
    found = evaluation()
    bare = found.spots_own.model_copy(update={"hit": None, "league": None})
    rows = {r.kind: r for r in accuracy.build(found.model_copy(update={"spots_own": bare})).rows}
    own = rows[AccuracyKind.spots_own]
    assert (own.ours, own.guess) == (None, None)
    assert (own.sample, own.sample_unit) == (40, SampleUnit.games)
    few = bare.model_copy(update={"maps": 0})
    rows = {r.kind: r for r in accuracy.build(found.model_copy(update={"spots_own": few})).rows}
    own = rows[AccuracyKind.spots_own]
    assert (own.sample, own.sample_unit) == (10, SampleUnit.teams)


# no interval is too few games; the guess over other tries is not compared
def test_no_interval_is_too_few_games() -> None:
    thin = evaluation().model_copy(update={"first_ban": note(4, 8, 2, None)})
    rows = {r.kind: r for r in accuracy.build(thin).rows}
    assert rows[AccuracyKind.first_ban_in_event].result == AccuracyResult.too_few_games


def test_habits_are_listed_with_their_result() -> None:
    habits = accuracy.build(evaluation()).habits
    assert [(h.habit, h.result) for h in habits] == [
        (HabitKey.trade, AccuracyResult.holds_up),
        (HabitKey.comp, AccuracyResult.holds_up),
    ]


# the research-only rows are added once, behind the rows `evaluate` computes
def test_the_snapshot_adds_only_kinds_evaluate_did_not_compute() -> None:
    kinds = [r.kind for r in accuracy.build(evaluation()).rows]
    assert len(kinds) == len(set(kinds))
    assert AccuracyKind.operator_holder_at_agent_select in kinds


# every snapshot row has a result and the same total for ours and the guess; counts only
def test_every_snapshot_row_has_a_result_and_equal_totals() -> None:
    raw = json.loads(accuracy.SNAPSHOT.read_text())
    assert raw
    for r in raw:
        assert set(r) - {"series", "in_three"} == {"kind", "ours", "guess", "result"}
        assert r["result"] in {v.value for v in AccuracyResult}
        if r["ours"] is None:  # a rate test (observed v expected) has no hit count to show
            assert r["guess"] is None
            assert r["series"] > 0  # every number carries its sample
            continue
        assert r["ours"]["total"] == r["guess"]["total"]
        assert set(r["ours"]) == {"count", "total"}
    assert {r["kind"] for r in raw} <= {k.value for k in AccuracyKind}


def test_a_snapshot_rate_test_serves_its_series() -> None:
    rows = {r.kind: r for r in accuracy.snapshot()}
    combo = rows[AccuracyKind.wall_flash_combo]
    assert (combo.sample, combo.sample_unit) == (152, SampleUnit.series)
    holder = rows[AccuracyKind.operator_holder_at_agent_select]
    assert (holder.sample, holder.sample_unit) == (None, None)


def test_the_snapshot_passes_the_leak_scan() -> None:
    assert payload("accuracy", "snapshot", json.loads(accuracy.SNAPSHOT.read_text())) == []


def test_every_test_key_the_rules_name_is_an_accuracy_kind_or_a_habit_test() -> None:
    named = {v for n, v in vars(rules).items() if n.endswith("_TEST") and isinstance(v, str)}
    assert {k for k in named if not k.startswith("habit.")} <= {k.value for k in AccuracyKind}
