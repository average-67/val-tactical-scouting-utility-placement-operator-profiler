from collections import Counter
from datetime import UTC, datetime

from val_scout.evaluate.player_holdout import Played, holder_test, pool_test
from val_scout.services.operator.holds import AgentRates


def day(d: int) -> datetime:
    return datetime(2025, 1, d, tzinfo=UTC)


def team_map(game: str, event: str, d: int, agents: dict[str, str], series: str = "s") -> list:
    return [
        Played(game, "t", series or game, event, "lotus", day(d), p, a) for p, a in agents.items()
    ]


FIVE = {"p1": "jett", "p2": "omen", "p3": "sova", "p4": "viper", "p5": "kayo"}


# earlier event: p1 holds the Operator; later: p2 holds it, and omen holds it most league-wide
def test_the_agent_rule_names_the_holder_the_earlier_holder_rule_misses() -> None:
    played = team_map("g1", "e1", 1, FIVE) + team_map("g2", "e2", 10, FIVE)
    held = {("g1", "t"): Counter({"p1": 4})}
    sole = {("g1", "t"): Counter({"p1": 4}), ("g2", "t"): Counter({"p2": 5, "p1": 1})}
    rates = AgentRates([(day(1), "omen", 9, 10), (day(1), "jett", 1, 10)])
    found = holder_test(played, sole, held, rates).found
    # only the second event is forecast (the first has no earlier games, so no known agents)
    assert found.counts == (5, 6, 1, 6)  # the agent rule: p2 (5 of 6); the earlier holder: p1


def test_the_league_rates_stop_before_the_event() -> None:
    played = team_map("g1", "e1", 1, FIVE) + team_map("g2", "e2", 10, FIVE)
    sole = {("g2", "t"): Counter({"p2": 5, "p1": 1})}
    rates = AgentRates([(day(1), "jett", 9, 10), (day(11), "omen", 10, 10)])  # omen only later
    found = holder_test(played, sole, {}, rates).found
    assert found.counts is not None
    assert found.counts[0] == 1  # p1 on jett, not p2


def test_a_roster_under_five_is_not_forecast() -> None:
    four = dict(list(FIVE.items())[:4])
    played = team_map("g1", "e1", 1, four) + team_map("g2", "e2", 10, four)
    sole = {("g2", "t"): Counter({"p1": 3})}
    found = holder_test(played, sole, {}, AgentRates([(day(1), "jett", 1, 2)])).found
    assert found.value is None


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
