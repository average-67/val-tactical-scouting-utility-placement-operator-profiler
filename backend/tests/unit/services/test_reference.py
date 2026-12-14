from val_scout.core.evidence import Evidence, Rate
from val_scout.schemas.enums import (
    EvalKind,
    HabitKey,
    HabitTest,
    Strength,
    Unit,
    VetoAction,
    VetoWindow,
)
from val_scout.schemas.reference import (
    Evaluation,
    HabitNote,
    RepeatNote,
    VetoHoldoutNote,
    VetoWindowNote,
)
from val_scout.services.reference import held_out, reference_tests


def note(x: int, n: int, bx: int, unit: Unit, low: float | None) -> RepeatNote:
    return RepeatNote(
        statistic=HabitTest.share_gain,
        maps=40,
        teams=10,
        value=x / n - bx / n,
        low=low,
        high=0.5,
        baseline=bx / n,
        hit=Rate(x=x, n=n, unit=unit),
        league=Rate(x=bx, n=n, unit=unit),
    )


def window(step: VetoAction, at: VetoWindow, hits: int, league: int, low: float) -> VetoWindowNote:
    return VetoWindowNote(
        step=step,
        window=at,
        series=30,
        steps=40,
        hits=hits,
        low=0.2,
        high=0.6,
        league_hits=league,
        gain=(hits - league) / 40,
        gain_low=low,
        gain_high=0.5,
        over_all=None,
        over_all_low=None,
        over_all_high=None,
    )


def evaluation() -> Evaluation:
    comp = HabitNote(
        key=HabitKey.comp, evidence=Evidence.repeats, **note(6, 10, 2, Unit.maps, 0.1).model_dump()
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
        spots_own=note(8, 10, 5, Unit.maps, 0.05),
        spots_standard=note(3, 10, 2, Unit.maps, -0.02),
        first_ban=note(4, 8, 2, Unit.series, 0.01),
        agent_pool=note(34, 100, 25, Unit.maps, 0.07),
        operator_curve=[],
        follow_up=plain,
        site_read=plain,
        site_read_plain=plain,
        site_read_league=plain,
        spots_player=note(33, 44, 22, Unit.maps, 0.26),
        spots_player_placeable=note(11, 16, 8, Unit.maps, 0.16),
        veto_holdout=VetoHoldoutNote(
            vetoed_series=30,
            scored_series=30,
            by_verdict=[],
            by_window=[
                window(VetoAction.ban, VetoWindow.meta, 20, 5, 0.2),
                window(VetoAction.ban, VetoWindow.season, 15, 5, 0.1),  # not the plan as shown
                window(VetoAction.pick, VetoWindow.meta, 9, 6, -0.01),
            ],
        ),
    )


# each test with counts gives the team's x/n, the league's on the same units, and the verdict
def test_held_out_rows_carry_both_counts_and_whether_they_beat_the_league() -> None:
    rows = {r.kind: r for r in held_out(evaluation())}
    assert list(rows) == [
        EvalKind.veto_first_ban,
        EvalKind.veto_pick,
        EvalKind.first_ban_in_event,
        EvalKind.comp,
        EvalKind.spots_own,
        EvalKind.spots_standard,
    ]
    ban = rows[EvalKind.veto_first_ban]
    assert (ban.hit.x, ban.hit.n, ban.hit.unit) == (20, 40, Unit.steps)
    assert ban.league is not None
    assert (ban.league.x, ban.league.n) == (5, 40)
    assert ban.evidence == Evidence.repeats
    assert rows[EvalKind.veto_pick].evidence == Evidence.history
    comp = rows[EvalKind.comp]
    assert comp.league is not None
    assert (comp.hit.x, comp.hit.n, comp.league.x, comp.hit.unit) == (6, 10, 2, Unit.maps)
    assert comp.evidence == Evidence.repeats
    assert comp.key == "habit.comp"
    assert rows[EvalKind.spots_standard].evidence == Evidence.history
    assert rows[EvalKind.first_ban_in_event].hit.unit == Unit.series


# a test without counts (an old cache, nothing to test) is left out, never given made-up counts
def test_a_test_without_counts_has_no_row() -> None:
    found = evaluation()
    bare = found.spots_own.model_copy(update={"hit": None, "league": None})
    rows = held_out(found.model_copy(update={"spots_own": bare}))
    assert EvalKind.spots_own not in {r.kind for r in rows}


# a test over one unit would publish that unit's result through its gain: no row
def test_a_test_under_the_floor_has_no_row() -> None:
    found = evaluation()
    one = Rate(x=1, n=1, unit=Unit.maps)
    thin = found.spots_own.model_copy(update={"hit": one, "league": one})
    rows = held_out(found.model_copy(update={"spots_own": thin}))
    assert EvalKind.spots_own not in {r.kind for r in rows}


# a habit test is keyed by habit and side only where the test ran per side; the spot and first
# ban tests by their kind; no interval is `untested`, an interval above 0 `repeats`
def test_test_notes_carry_their_key_and_evidence() -> None:
    notes = {n.key: n for n in reference_tests(evaluation())}
    assert list(notes) == [
        "habit.trade",
        "habit.comp",
        "spots_own",
        "spots_standard",
        "first_ban_in_event",
        "spots_player",
        "spots_player_placeable",
        "agent_pool_last20_on_map",
        "utility_follow_up",
        "site_read",
    ]
    assert notes["habit.trade"].evidence == Evidence.repeats
    assert notes["spots_own"].evidence == Evidence.repeats
    assert notes["spots_standard"].evidence == Evidence.history
    thin = evaluation().model_copy(update={"first_ban": note(4, 8, 2, Unit.series, None)})
    assert {n.key: n.evidence for n in reference_tests(thin)}[
        "first_ban_in_event"
    ] == Evidence.untested


# the agent pool test comes from the evaluation, so a `test` value resolves to the numbers
# `val-scout evaluate` counted
def test_the_pool_test_carries_the_evaluation_counts() -> None:
    notes = {n.key: n for n in reference_tests(evaluation())}
    pool = notes["agent_pool_last20_on_map"]
    assert pool.hit is not None
    assert pool.league is not None
    assert (pool.hit.x, pool.hit.n, pool.league.x, pool.hit.unit) == (34, 100, 25, Unit.maps)
    assert (pool.low, pool.evidence, pool.strength) == (0.07, Evidence.repeats, Strength.weak)


# the player spot tests come from the evaluation, with its counts and the league's
def test_the_player_spot_tests_carry_the_evaluation_counts() -> None:
    notes = {n.key: n for n in reference_tests(evaluation())}
    own, placeable = notes["spots_player"], notes["spots_player_placeable"]
    assert own.hit is not None
    assert placeable.league is not None
    assert (own.hit.x, own.hit.n, own.hit.unit) == (33, 44, Unit.maps)
    assert (placeable.league.x, placeable.low) == (8, 0.16)
    assert (own.evidence, placeable.evidence) == (Evidence.repeats, Evidence.repeats)
