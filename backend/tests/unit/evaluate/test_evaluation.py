from datetime import UTC, datetime

import pytest

from val_scout.dao.reads.evaluation import Unit
from val_scout.evaluate.base.bootstrap import share_gain
from val_scout.evaluate.habits.halves import brier_skill, correlation, later_games


def _day(day: int) -> datetime:
    return datetime(2025, 1, day, tzinfo=UTC)


def test_the_later_half_holds_the_rest_after_the_first_half_by_date() -> None:
    found = [Unit(d, d, "e", _day(d), "a", "bind", won=True) for d in (5, 1, 3, 2, 4)]
    found.append(Unit(9, 9, "e", _day(1), "b", "bind", won=False))
    assert later_games(found) == {(3, "a"), (4, "a"), (5, "a"), (9, "b")}


def test_teams_that_keep_their_order_correlate_fully() -> None:
    halves = {str(t): ((t, 100), (t + 1, 100)) for t in range(10, 20)}
    found = correlation(halves, least=60)
    assert (found.value, found.low, found.high, len(found.teams)) == (1.0, 1.0, 1.0, 10)


def test_a_team_under_the_least_units_in_a_half_is_left_out() -> None:
    halves = {"1": ((1, 100), (2, 100)), "2": ((2, 100), (3, 100)), "3": ((3, 100), (1, 10))}
    assert correlation(halves, least=60).teams == {"1", "2"}


def test_too_few_teams_give_no_correlation() -> None:
    found = correlation({"1": ((1, 100), (2, 100))}, least=60)
    assert (found.value, found.low, found.high, found.teams) == (None, None, None, {"1"})


def test_a_steady_team_habit_beats_the_league_rate() -> None:
    cells = {
        str(t): {"lotus": ((90 if t % 2 else 10, 100), (90 if t % 2 else 10, 100))}
        for t in range(8)
    }
    found = brier_skill(cells, prior=30)
    assert found.value is not None
    assert found.value > 0.5
    assert found.low is not None
    assert found.low > 0


def test_a_habit_no_team_keeps_gains_nothing() -> None:
    cells = {str(t): {"lotus": ((90 if t % 2 else 10, 100), (50, 100))} for t in range(8)}
    found = brier_skill(cells, prior=30)
    assert found.value is not None
    assert found.value < 0


def test_the_share_gain_is_the_team_hit_share_minus_the_baseline() -> None:
    found = share_gain({"1": (6, 10, 2, 10), "2": (4, 10, 3, 10)})
    assert found.value == pytest.approx(0.25)
    assert found.baseline == pytest.approx(0.25)
    assert found.teams == {"1", "2"}
    assert found.counts == (10, 20, 5, 20)


def test_the_interval_does_not_depend_on_the_order_teams_come_in() -> None:
    halves = {str(t): ((t * 7 % 11, 100), (t * 5 % 13, 100)) for t in range(20)}
    backwards = dict(reversed(halves.items()))
    assert correlation(halves) == correlation(backwards)
