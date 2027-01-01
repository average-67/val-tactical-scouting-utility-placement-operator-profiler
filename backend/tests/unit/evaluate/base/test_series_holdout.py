from datetime import UTC, datetime

from val_scout.evaluate.base.series_holdout import Row, holdout


def _at(day: int) -> datetime:
    return datetime(2025, 1, day, tzinfo=UTC)


def _league(*, steady: bool) -> list[Row]:
    rows = []
    for t in range(8):
        for event, day in (("a", 1), ("b", 10)):
            for i in range(5):
                game = 10 * day * 100 + 10 * t + i
                light = t % 2 == 0 if steady or event == "a" else t % 2 == 1
                rows.append(Row(game, game, event, _at(day + i), str(t), "", 4 * light, 4))
    return rows


def test_a_team_that_keeps_its_habit_beats_the_league_rate() -> None:
    note = holdout(_league(steady=True), 10, 4)
    assert note.value is not None
    assert note.value > 0.3
    assert note.low is not None
    assert note.low > 0
    assert note.hit is not None
    assert (note.teams, note.maps, note.hit.count, note.hit.total) == (8, 72, 144, 288)


def test_a_habit_that_flips_gains_less() -> None:
    flipped, steady = (holdout(_league(steady=s), 10, 4).value for s in (False, True))
    assert flipped is not None
    assert steady is not None
    assert flipped < steady


def test_series_starting_together_have_no_history() -> None:
    first = [r for r in _league(steady=True) if r.at == _at(1)]
    assert holdout(first, 10, 4).value is None
