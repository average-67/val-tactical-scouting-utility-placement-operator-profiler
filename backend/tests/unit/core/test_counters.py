from val_scout.core.counters import (
    ECO_WIN_SHARE,
    FIRST_BAN_SHARE,
    MIN_ROUNDS,
    OPERATOR_AGENT_SHARE,
    OPERATOR_HOLD_SHARE,
    SPOT_SHARE,
)
from val_scout.core.floor import MIN_CELL


def test_counter_thresholds_are_shares_and_round_floor_is_respected() -> None:
    assert all(
        0 < threshold <= 1
        for threshold in (
            OPERATOR_HOLD_SHARE,
            OPERATOR_AGENT_SHARE,
            SPOT_SHARE,
            FIRST_BAN_SHARE,
            ECO_WIN_SHARE,
        )
    )
    assert MIN_ROUNDS >= MIN_CELL
