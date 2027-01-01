from datetime import UTC, datetime

import pytest

from val_scout.core.numbers.rating import (
    FIT_FROM,
    READY,
    START,
    TEXTBOOK,
    Fit,
    Ratings,
    Result,
    band_of,
    rated,
    walk,
)


def _games(count: int) -> list[Result]:
    return [
        Result(
            game=i,
            series=i,
            started_at=datetime(2025, 1, 1 + i % 28, i // 28, tzinfo=UTC),
            first="a" if i % 2 else "b",
            second="b" if i % 2 else "a",
            first_won=bool(i % 2),
            season=2025,
            map="bind",
            margin=0.3 if i % 2 else -0.3,
            fits=True,
        )
        for i in range(count)
    ]


def test_a_team_that_wins_gets_the_higher_rating() -> None:
    ratings = rated(_games(30))
    assert ratings.rating["a"] > START > ratings.rating["b"]
    assert (ratings.games["a"], ratings.wins["a"], ratings.wins["b"]) == (30, 30, 0)


def test_a_map_is_called_before_it_is_in_the_rating() -> None:
    called = list(walk(_games(30)))
    assert called[0].p_first == pytest.approx(0.5)
    assert called[-1].p_first != pytest.approx(0.5)
    assert [c.ready for c in called][:READY] == [False] * READY
    assert called[READY].ready


def test_a_new_season_pulls_ratings_back_towards_the_start() -> None:
    ratings = Ratings()
    ratings.enter(2025)
    for _ in range(10):
        ratings.add("a", "b", first_won=True, margin=0.3)
    before = ratings.rating["a"]
    ratings.enter(2026)
    assert START < ratings.rating["a"] < before


def test_the_fit_scale_grows_when_the_gap_predicts_well() -> None:
    fit = Fit()
    start = fit.scale
    fit.refit([100.0, -100.0, 50.0, -50.0, 80.0, -80.0], [True, False, True, False, True, False])
    assert fit.scale > start


def test_bands_cover_zero_to_one() -> None:
    assert (band_of(0.0), band_of(0.5), band_of(0.99)) == ("0_30", "50_60", "70_100")


def test_a_game_without_a_season_starts_no_new_season() -> None:
    plain, mixed = Ratings(), Ratings()
    for ratings, seasons in ((plain, (2026, 2026)), (mixed, (2026, 0, 2026))):
        ratings.enter(seasons[0])
        ratings.add("a", "b", first_won=True, margin=0.3)
        for season in seasons[1:]:
            ratings.enter(season)
    assert mixed.rating["a"] == plain.rating["a"] > START


def test_a_map_that_may_not_fit_moves_the_ratings_and_not_the_scale() -> None:
    games = _games(FIT_FROM + 20)
    fitted, bare = rated(games), rated([g._replace(fits=False) for g in games])
    assert bare.rating == fitted.rating
    assert bare.fit.scale == TEXTBOOK != fitted.fit.scale


def test_a_close_map_moves_less_and_a_new_team_moves_more() -> None:
    def after(margin: float, *, known: int = 0) -> Ratings:
        ratings = Ratings()
        ratings.games["a"] = known
        ratings.add("a", "b", first_won=True, margin=margin)
        return ratings

    close, clear = after(0.1), after(0.5)
    assert START < close.rating["a"] < clear.rating["a"]
    assert after(0.5, known=50).rating["a"] < clear.rating["a"]
    assert after(0.5, known=50).rating["b"] == clear.rating["b"]
