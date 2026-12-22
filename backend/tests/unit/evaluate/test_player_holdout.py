from datetime import UTC, datetime

from val_scout.evaluate.player_holdout import Played, pool_test


def day(d: int) -> datetime:
    return datetime(2025, 1, d, tzinfo=UTC)


def pool_rows() -> list:
    # p1: three maps on lotus with jett, one with omen on ascent; then a lotus map in a later event
    rows = []
    for i, (m, a) in enumerate([("lotus", "jett"), ("ascent", "omen"), ("ascent", "omen")]):
        rows.append(Played(f"g{i}", "t", f"s{i}", "e1", m, day(i + 1), "p1", a))
    rows.append(Played("g9", "t", "s9", "e2", "lotus", day(20), "p1", "jett"))
    return rows


# the map's agent comes first although another agent is more common in the last maps
def test_the_pool_ranks_the_agent_played_on_the_map_first() -> None:
    found = pool_test(pool_rows()).found
    assert found.counts == (1, 1, 0, 1)  # jett; the all-history favourite is omen


def _maps(*found: tuple[str, str, int], team: str = "t") -> list[Played]:
    out = []
    for m, agent, n in found:
        out += [(m, agent)] * n
    return [
        Played(f"{team}{i}", team, f"{team}{i}", "e1", m, day(i + 1), "p1", a)
        for i, (m, a) in enumerate(out)
    ]


NEXT = Played("g9", "t", "s9", "e2", "lotus", day(28), "p1", "jett")


def test_the_forecast_is_the_first_agent_of_the_served_ranking() -> None:
    # the last 20 maps on lotus say jett 2, omen 1; 17 omen maps elsewhere do not count
    earlier = _maps(("lotus", "jett", 2), ("lotus", "omen", 1), ("ascent", "omen", 17))
    assert pool_test([*earlier, NEXT]).found.counts == (1, 1, 0, 1)


def test_a_map_the_player_never_played_has_no_served_ranking_to_test() -> None:
    assert pool_test([*_maps(("ascent", "omen", 5)), NEXT]).games == 0


def test_maps_with_another_team_are_not_the_teams_history() -> None:
    assert pool_test([*_maps(("lotus", "jett", 5), team="old"), NEXT]).games == 0
