from datetime import UTC, datetime

from val_scout.evaluate.event_holdout import Row, holdout
from val_scout.schemas.enums import Unit


def _at(day: int) -> datetime:
    return datetime(2025, 1, day, tzinfo=UTC)


def _league(*, steady: bool) -> list[Row]:
    rows = []
    # event "a" (days 1-5) is history, event "b" (days 10-14) is forecast; even teams always buy
    # light in 4 rounds a map, odd teams never (or, not steady, the other way round in event b)
    for t in range(8):
        for event, day in (("a", 1), ("b", 10)):
            for i in range(5):
                game = f"{event}{t}{i}"
                light = t % 2 == 0 if steady or event == "a" else t % 2 == 1
                rows.append(Row(game, f"s{game}", event, _at(day + i), str(t), "", 4 * light, 4))
    return rows


def test_a_team_that_keeps_its_habit_beats_the_league_rate() -> None:
    note = holdout(_league(steady=True), 10, 4, Unit.rounds)
    assert note.value is not None
    assert note.value > 0.3
    assert note.low is not None
    assert note.low > 0
    assert note.hit is not None
    assert (note.teams, note.maps, note.hit.x, note.hit.n) == (8, 40, 80, 160)


def test_a_habit_that_flips_between_events_gains_nothing() -> None:
    note = holdout(_league(steady=False), 10, 4, Unit.rounds)
    assert note.value is not None
    assert note.value < 0


def test_the_first_event_has_no_history_to_forecast_from() -> None:
    only_a = [r for r in _league(steady=True) if r.event == "a"]
    assert holdout(only_a, 10, 4, Unit.rounds).value is None
