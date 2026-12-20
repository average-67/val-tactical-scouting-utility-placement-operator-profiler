from val_scout.core.traits import Survival, main_agent, pooled


def _league() -> Survival:
    found = Survival()
    for i in range(8):
        found.add(f"t{i}", f"p{i}", "jett", 100 + 10 * i, 200)
    found.add("t0", "p0", "sova", 5, 10)
    found.add("t9", "few", "jett", 3, 20)
    return found


def test_the_main_agent_is_the_one_with_most_rounds_then_the_name() -> None:
    assert main_agent({"sova": (5, 10), "jett": (100, 200)}) == "jett"
    assert main_agent({"sova": (5, 10), "jett": (5, 10)}) == "jett"
    assert pooled([(1, 2), (3, 4)]) == (4, 6)


def test_the_league_is_every_other_team_on_the_main_agent() -> None:
    standing = _league().standing("t0", "p0")
    others = sum(100 + 10 * i for i in range(1, 8)) + 3
    assert (standing.rate.count, standing.rate.total) == (105, 210)
    assert standing.league is not None
    assert (standing.league.count, standing.league.total) == (others, 7 * 200 + 20)
