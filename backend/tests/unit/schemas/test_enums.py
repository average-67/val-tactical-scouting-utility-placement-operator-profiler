from val_scout.core import rules
from val_scout.schemas.enums import CheckKey, HabitKey, Side


def test_the_check_keys_cover_every_test_the_rules_name() -> None:
    named = {v for n, v in vars(rules).items() if n.endswith("_TEST") and isinstance(v, str)}
    named |= {rules.habit_test(key, side) for key in HabitKey for side in (None, *Side)}
    assert named <= {k.value for k in CheckKey}
