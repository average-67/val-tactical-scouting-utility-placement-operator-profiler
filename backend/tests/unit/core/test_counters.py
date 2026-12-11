from val_scout.core import counters as c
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


def test_the_thresholds_are_the_documented_ones() -> None:
    assert (
        c.OPERATOR_HOLD_SHARE,
        c.OPERATOR_AGENT_SHARE,
        c.SPOT_SHARE,
        c.FIRST_BAN_SHARE,
        c.ECO_WIN_SHARE,
        c.MIN_SERIES,
        c.SPOT_LEAGUE_GAP,
    ) == (0.4, 0.5, 0.6, 0.5, 0.3, 4, 0.10)
