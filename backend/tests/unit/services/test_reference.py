from val_scout.core.evidence import Rate
from val_scout.schemas.enums import EvalKind, HabitKey, HabitTest, Unit, VetoAction, VetoWindow
from val_scout.schemas.reference import (
    Evaluation,
    HabitNote,
    RepeatNote,
    VetoHoldoutNote,
    VetoWindowNote,
)
from val_scout.services.reference import held_out


def note(x: int, n: int, bx: int, unit: Unit, low: float | None) -> RepeatNote:
    return RepeatNote(
        test=HabitTest.share_gain,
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
    comp = HabitNote(key=HabitKey.comp, repeats=True, **note(6, 10, 2, Unit.maps, 0.1).model_dump())
    plain = RepeatNote(
        test=HabitTest.correlation, maps=40, teams=10, value=0.4, low=0.2, high=0.6, baseline=None
    )
    trade = HabitNote(key=HabitKey.trade, repeats=True, **plain.model_dump())
    return Evaluation(
        habit_notes=[trade, comp],
        spots_own=note(8, 10, 5, Unit.maps, 0.05),
        spots_standard=note(3, 10, 2, Unit.maps, -0.02),
        first_ban=note(4, 8, 2, Unit.series, 0.01),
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
    assert (ban.league.x, ban.league.n) == (5, 40)
    assert ban.beats_league
    assert not rows[EvalKind.veto_pick].beats_league
    comp = rows[EvalKind.comp]
    assert (comp.hit.x, comp.hit.n, comp.league.x, comp.hit.unit) == (6, 10, 2, Unit.maps)
    assert comp.beats_league
    assert not rows[EvalKind.spots_standard].beats_league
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
