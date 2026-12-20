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


def test_a_player_is_ranked_among_players_with_the_same_main_agent() -> None:
    top = _league().standing("t7", "p7")
    assert (top.rate.count, top.rate.total, top.rank, top.of) == (170, 200, 1, 8)
    assert _league().standing("t0", "p0").rank == 8


def test_the_league_is_every_other_team_on_the_main_agent() -> None:
    standing = _league().standing("t0", "p0")
    others = sum(100 + 10 * i for i in range(1, 8)) + 3
    assert standing.league == round(others / (7 * 200 + 20), 3)


def test_under_150_rounds_has_no_rank_and_neither_has_an_unranked_trait() -> None:
    assert _league().standing("t9", "few").rank is None
    assert _league().standing("t7", "p7", ranked=False).rank is None
