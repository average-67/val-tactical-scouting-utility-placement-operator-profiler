from datetime import UTC, datetime

import pytest

from val_scout.core.rating import READY, START, Fit, Ratings, band_of, rated, walk


def _games(count: int) -> list[dict]:
    return [
        {
            "game": f"g{i}",
            "series": f"s{i}",
            "started_at": datetime(2025, 1, 1 + i % 28, i // 28, tzinfo=UTC),
            "first": "a" if i % 2 else "b",
            "second": "b" if i % 2 else "a",
            "winner": "a",
            "margin": 0.3 if i % 2 else -0.3,
            "season": 2025,
        }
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


def test_a_clear_win_moves_a_rating_more_than_a_close_one() -> None:
    clear, close = Ratings(), Ratings()
    clear.add("a", "b", first_won=True, margin=10 / 16)
    close.add("a", "b", first_won=True, margin=2 / 24)
    assert clear.rating["a"] > close.rating["a"] > START


def test_a_new_team_moves_faster() -> None:
    ratings = Ratings()
    ratings.games["a"] = 50
    ratings.add("a", "b", first_won=True, margin=0.3)
    assert START - ratings.rating["b"] > ratings.rating["a"] - START > 0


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
