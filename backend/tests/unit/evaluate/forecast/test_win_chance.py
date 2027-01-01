from datetime import UTC, datetime

from val_scout.core.numbers.rating import Result
from val_scout.evaluate.forecast.win_chance import score as win_test


def _result(game: int, at: datetime, teams: str, winner: str, margin: float) -> Result:
    first, second = teams
    return Result(
        game=game,
        series=game // 2,
        started_at=at,
        first=first,
        second=second,
        first_won=winner == first,
        season=at.year,
        map="bind",
        margin=margin,
        fits=True,
    )


def _results() -> list[Result]:
    out = []
    for i in range(120):
        teams = "abcd"[i % 4] + "abcd"[(i + 1) % 4]
        at = datetime(2025 if i < 60 else 2026, 1, 1 + i % 28, i // 28, tzinfo=UTC)
        out.append(_result(i, at, teams, min(teams), 0.3 if teams[0] < teams[1] else -0.3))
    return out


def test_a_stable_league_beats_the_team_with_the_better_record() -> None:
    note, _, bands = win_test(_results())
    assert note.value is not None
    assert note.value > 0
    assert note.low is not None
    assert note.low > 0
    assert note.hit is not None
    assert note.hit.total == note.maps
    assert note.league is not None
    assert note.league.total == note.maps
    assert sum(b.rate.total for b in bands) == 2 * note.maps


def test_no_ready_map_is_untested() -> None:
    note, under, bands = win_test(_results()[:6])
    assert (note.value, note.hit, bands) == (None, None, [])
    assert under.maps == 3


def test_the_maps_under_ten_have_their_own_test_row() -> None:
    results = _results()
    results += [
        _result(200 + 2 * i, datetime(2026, 2, 1 + i, tzinfo=UTC), "ae", "a", 0.3) for i in range(3)
    ]
    note, under, _ = win_test(results)
    assert under.key == "win_estimate_under_ready"
    assert under.key != note.key
    assert (under.maps, note.maps) == (19, 100)
    assert under.hit is not None
    assert under.hit.total == 19
