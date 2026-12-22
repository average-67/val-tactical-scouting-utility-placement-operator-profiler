from datetime import UTC, datetime

from val_scout.evaluate.recent import Played, blend, holdout


def _at(day: int) -> datetime:
    return datetime(2025, 1, 1 + day, tzinfo=UTC)


def _league(*, drifting: bool) -> list[Played]:
    rows = []
    # 6 teams, 12 series each: the first 6 series 0 of 10 light buys, the last 6 either 10 of 10
    # (the habit moved) or 0 of 10 again
    for t in range(6):
        for i in range(12):
            x = 10 if drifting and i >= 6 else 0
            rows.append(Played(str(t), f"s{t}-{i}", _at(i), x, 10))
    return rows


def test_the_blend_is_the_recent_count_and_ten_rounds_of_the_served_rate() -> None:
    assert blend([(4, 8)], 0.5) == (4 + 10 * 0.5) / (8 + 10)
    assert blend([], 0.3) == 0.3


def test_a_habit_that_moved_is_forecast_better_by_the_last_series() -> None:
    note = holdout(_league(drifting=True), 10, 4)
    assert note.value is not None
    assert note.value > 0.1
    assert note.hit is not None
    assert note.hit.total > 0


def test_a_steady_habit_is_not_forecast_better_by_the_last_series() -> None:
    note = holdout(_league(drifting=False), 10, 4)
    assert note.value is None or note.value <= 0.01


def test_the_first_series_have_no_history_to_forecast_from() -> None:
    assert holdout([Played("a", "s1", _at(1), 1, 4)], 10, 4).value is None


def test_series_that_start_together_do_not_forecast_each_other() -> None:
    early = [Played("a", "s0", _at(0), 0, 10), Played("b", "s0", _at(0), 5, 10)]
    twins = [Played("a", "s1", _at(1), 10, 10), Played("a", "s2", _at(1), 10, 10)]
    both = holdout([*early, *twins], 10, 4)
    one = holdout([*early, twins[0]], 10, 4)
    assert both.value == one.value  # each twin gets the forecast it gets alone
