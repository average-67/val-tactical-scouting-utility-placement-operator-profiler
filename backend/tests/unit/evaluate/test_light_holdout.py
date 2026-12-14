from datetime import UTC, datetime

from val_scout.evaluate.light_holdout import Game, holdout


def _at(day: int) -> datetime:
    return datetime(2025, 1, day, tzinfo=UTC)


def _league(*, steady: bool) -> tuple[list[Game], dict[tuple[str, str], tuple[int, int]]]:
    games, counts = [], {}
    # event "a" (days 1-5) is history, event "b" (days 10-14) is forecast; even teams always buy
    # light in 4 rounds a map, odd teams never (or, not steady, the other way round in event b)
    for t in range(8):
        for event, day in (("a", 1), ("b", 10)):
            for i in range(5):
                game = f"{event}{t}{i}"
                games.append(Game(game, str(t), f"s{game}", event, _at(day + i)))
                light = t % 2 == 0 if steady or event == "a" else t % 2 == 1
                counts[str(t), game] = (4 if light else 0, 4)
    return games, counts


def test_a_team_that_keeps_its_habit_beats_the_league_rate() -> None:
    games, counts = _league(steady=True)
    note = holdout(games, counts, prior=10)
    assert note.value is not None
    assert note.value > 0.3
    assert note.low is not None
    assert note.low > 0
    assert note.hit is not None
    assert (note.teams, note.maps, note.hit.x, note.hit.n) == (8, 40, 80, 160)


def test_a_habit_that_flips_between_events_gains_nothing() -> None:
    games, counts = _league(steady=False)
    note = holdout(games, counts, prior=10)
    assert note.value is not None
    assert note.value < 0


def test_the_first_event_has_no_history_to_forecast_from() -> None:
    games, counts = _league(steady=True)
    only_a = [g for g in games if g.event == "a"]
    assert holdout(only_a, counts).value is None
