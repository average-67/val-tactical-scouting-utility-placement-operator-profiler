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
