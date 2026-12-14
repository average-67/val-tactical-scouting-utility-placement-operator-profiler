from val_scout.core.last import LastGame, last_count, last_key, plan_last


def _team(maps: list[str]) -> list[LastGame]:
    return [LastGame(f"g{i}", "2025") for i, _ in enumerate(maps)]


def test_keys_and_words() -> None:
    assert last_key(5) == "last-5"
    assert last_count("last-10") == 10
    assert last_count("last-7") is None
    assert last_count("lasts-5") is None


def test_a_team_with_no_more_maps_than_n_has_no_window() -> None:
    found = plan_last(_team(["a"] * 5))
    assert not found.served


def test_the_window_is_the_newest_n_maps() -> None:
    found = plan_last(_team(["a", "b"] * 7))  # 14 maps
    assert found.served["last-5"] == frozenset(f"g{i}" for i in range(9, 14))
    assert found.served["last-10"] == frozenset(f"g{i}" for i in range(4, 14))
    assert "last-20" not in found.served


def test_a_window_reads_its_league_in_the_season_of_its_newest_map() -> None:
    games = [LastGame(f"g{i}", "2024" if i < 8 else "2025") for i in range(14)]
    found = plan_last(games)
    assert found.seasons["last-10"] == "2025"


def test_every_team_with_more_maps_than_n_gets_the_window() -> None:
    # all of one unit, or all of different units: no map is left out of a window
    assert set(plan_last(_team(["a"] * 11)).served) == {"last-5", "last-10"}
    assert set(plan_last(_team(list("abcdefgh"))).served) == {"last-5"}
