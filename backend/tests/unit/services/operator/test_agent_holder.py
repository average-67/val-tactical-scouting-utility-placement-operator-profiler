from datetime import UTC, datetime

from val_scout.services.operator.holds import AgentRates, agent_holder


def day(d: int) -> datetime:
    return datetime(2025, 1, d, tzinfo=UTC)


def test_rates_count_only_games_strictly_before_the_cutoff() -> None:
    rates = AgentRates([(day(5), "jett", 1, 4), (day(1), "jett", 3, 4), (day(5), "sova", 2, 4)])
    assert rates.before("jett", day(1)) == 0
    assert rates.before("jett", day(2)) == 3 / 4
    assert rates.before("jett", day(6)) == 4 / 8  # both days, whatever the order they came in
    assert rates.before("jett", None) == 4 / 8
    assert rates.before("omen", None) == 0  # an agent never seen


def test_the_holder_is_the_player_on_the_agent_with_the_highest_rate() -> None:
    rate = {"jett": 0.2, "omen": 0.4}
    assert agent_holder({"Ace": "jett", "Bee": "omen"}, rate.__getitem__) == "Bee"


def test_equal_rates_go_to_the_first_handle_and_nobody_gives_no_holder() -> None:
    assert agent_holder({"Zed": "jett", "Amy": "omen"}, lambda _: 0.3) == "Amy"
    assert agent_holder({}, lambda _: 0.3) is None
