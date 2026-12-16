import pytest

from val_scout.core.evidence import Evidence
from val_scout.core.rules import SHRINK, shrink_of, strength_of
from val_scout.schemas.enums import HabitKey, HabitTest, Side, Strength
from val_scout.schemas.reference import Evaluation, HabitNote
from val_scout.services import habits


@pytest.mark.parametrize(
    ("statistic", "value", "low", "want"),
    [
        (HabitTest.correlation, 0.587, 0.421, Strength.strong),
        (HabitTest.correlation, 0.412, 0.200, Strength.moderate),
        (HabitTest.correlation, 0.223, 0.024, Strength.weak),
        (HabitTest.correlation, 0.05, 0.01, Strength.none),
        (HabitTest.share_gain, 0.272, 0.131, Strength.strong),
        (HabitTest.share_gain, 0.152, 0.121, Strength.moderate),
        (HabitTest.share_gain, 0.043, 0.023, Strength.weak),
        (HabitTest.share_gain, 0.02, 0.01, Strength.none),
        (HabitTest.brier_skill, 0.021, 0.004, Strength.weak),
        (HabitTest.brier_skill, 0.0, -0.003, Strength.none),
        (HabitTest.correlation, 0.6, -0.1, Strength.none),  # the interval reaches 0
        (HabitTest.correlation, None, None, Strength.none),
    ],
)
def test_strength_comes_from_the_measured_cutoffs(
    statistic: HabitTest, value: float | None, low: float | None, want: Strength
) -> None:
    assert strength_of(statistic, value, low) == want


def _note(key: HabitKey, side: Side | None, test: HabitTest, value: float, low: float) -> HabitNote:
    return HabitNote(
        key=key,
        side=side,
        evidence=Evidence.history,
        hit=None,
        league=None,
        statistic=test,
        maps=0,
        teams=0,
        value=value,
        low=low,
        high=value + 0.1,
        baseline=None,
    )


# the strength a habit carries is the cutoff applied to its evaluation note, never a table
def test_habit_strengths_come_from_the_evaluation_notes() -> None:
    notes = [
        _note(HabitKey.pace, Side.attacker, HabitTest.correlation, 0.587, 0.421),
        _note(HabitKey.pace, Side.defender, HabitTest.correlation, 0.2, 0.05),
        _note(HabitKey.trade, None, HabitTest.correlation, 0.384, 0.203),
        _note(HabitKey.pistol, None, HabitTest.brier_skill, 0.0, -0.003),
    ]
    found = habits.strengths(Evaluation.model_construct(habit_notes=notes))
    assert found[HabitKey.pace, Side.attacker] == Strength.strong
    assert found[HabitKey.pace, Side.defender] == Strength.weak
    assert found[HabitKey.trade, None] == Strength.moderate
    assert found[HabitKey.pistol, None] == Strength.none


def test_a_habit_without_a_note_has_no_strength() -> None:
    assert habits.strength({}, HabitKey.pace, Side.attacker) == Strength.none
    # a habit tested on the sides pooled is found under no side
    found = {(HabitKey.trade, None): Strength.moderate}
    assert habits.strength(found, HabitKey.trade, Side.defender) == Strength.moderate


def test_shrinkage_uses_100_to_300_pseudo_units() -> None:
    assert all(100 <= k <= 300 for k in SHRINK.values())


# the k evaluate tests with is the k the habit is served with
def test_the_tested_k_is_the_served_k() -> None:
    for (key, side), k in SHRINK.items():
        assert shrink_of(key, side) == k
    assert shrink_of(HabitKey.trade) == SHRINK[HabitKey.trade, Side.attacker]
    assert SHRINK[HabitKey.trade, Side.attacker] == SHRINK[HabitKey.trade, Side.defender]
    assert (
        SHRINK[HabitKey.operator_gun_buys, Side.attacker]
        == SHRINK[HabitKey.operator_gun_buys, Side.defender]
    )
