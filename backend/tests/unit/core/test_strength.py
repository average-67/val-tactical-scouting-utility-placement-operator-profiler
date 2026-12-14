import pytest

from val_scout.core.rules import HABIT_STRENGTH, SHRINK, habit_strength, strength_of
from val_scout.schemas.enums import HabitKey, HabitTest, Side, Strength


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


# the strength each habit carries is the cutoff applied to its docs/evaluation.md value
def test_habit_strengths_match_the_evaluation_values() -> None:
    tests = {
        (HabitKey.pace, Side.attacker): (HabitTest.correlation, 0.587, 0.421),
        (HabitKey.pace, Side.defender): (HabitTest.correlation, 0.412, 0.200),
        (HabitKey.trade, Side.attacker): (HabitTest.correlation, 0.384, 0.203),
        (HabitKey.post_plant, Side.attacker): (HabitTest.correlation, 0.452, 0.198),
        (HabitKey.spacing, Side.attacker): (HabitTest.correlation, 0.223, 0.024),
        (HabitKey.operator_gun_buys, Side.attacker): (HabitTest.brier_skill, 0.021, 0.004),
        (HabitKey.pistol, None): (HabitTest.brier_skill, 0.0, -0.003),
        (HabitKey.light_buy, None): (HabitTest.brier_skill, 0.021, 0.014),
        (HabitKey.comp, None): (HabitTest.share_gain, 0.175, 0.119),
    }
    for (key, side), args in tests.items():
        assert habit_strength(key, side) == strength_of(*args), (key, side)
    assert HABIT_STRENGTH[HabitKey.pace, Side.attacker] == Strength.strong


def test_shrinkage_uses_100_to_300_pseudo_units() -> None:
    assert all(100 <= k <= 300 for k in SHRINK.values())
