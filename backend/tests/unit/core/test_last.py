from val_scout.core.last import LastGame, last_count, last_key, plan_last
from val_scout.core.windows import window_label


def _team(maps: list[str]) -> list[LastGame]:
    return [LastGame(f"g{i}", (m, "Cup", "2025")) for i, m in enumerate(maps)]


def test_keys_and_words() -> None:
    assert last_key(5) == "last-5"
    assert last_count("last-10") == 10
    assert last_count("last-7") is None
    assert last_count("lasts-5") is None
    assert window_label("last-20") == "last 20 maps"


def test_a_team_with_no_more_maps_than_n_has_no_window() -> None:
    found = plan_last(_team(["a"] * 5))
    assert not found.served
    assert not found.unavailable


def test_the_window_is_the_newest_n_maps() -> None:
    found = plan_last(_team(["a", "b"] * 7))  # 14 maps
    assert found.served["last-5"] == frozenset(f"g{i}" for i in range(9, 14))
    assert found.served["last-10"] == frozenset(f"g{i}" for i in range(4, 14))
    assert "last-20" not in found.served


def test_a_window_one_kept_map_short_of_all_is_not_served() -> None:
    # 11 maps of one unit: last-10 leaves 1 kept map against all
    found = plan_last(_team(["a"] * 11))
    assert "last-10" in found.unavailable
    assert found.served["last-5"]  # 11 - 5 = 6


def test_under_two_kept_maps_is_listed_as_unavailable() -> None:
    # the newest 5 maps are 5 different units: none is kept in the window
    found = plan_last(_team(list("abcdefgh")))
    assert found.unavailable.get("last-5") == 5
    assert "last-5" not in found.served


def test_a_fixed_window_one_kept_map_apart_blocks_it() -> None:
    games = _team(["a"] * 12)
    season_but_one = frozenset(g.game for g in games[1:])  # last-10 would sit one map inside it
    found = plan_last(games, [season_but_one], counts=(10,))
    assert "last-10" in found.unavailable


def test_a_window_reads_its_league_in_the_season_of_its_newest_map() -> None:
    games = [LastGame(f"g{i}", ("a", "Cup", "2024" if i < 8 else "2025")) for i in range(14)]
    found = plan_last(games)
    assert found.seasons["last-10"] == "2025"
