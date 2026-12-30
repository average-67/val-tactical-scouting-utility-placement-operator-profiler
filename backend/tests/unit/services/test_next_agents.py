from datetime import UTC, datetime

from val_scout.services.next_agents import AgentBook, Lineup, walk

FIVE = {"a": "jett", "b": "omen", "c": "sova", "d": "cypher", "e": "raze"}


def lineup(day: int, agents: dict[str, str] = FIVE, map_name: str = "bind") -> Lineup:
    at = datetime(2026, 1, day, tzinfo=UTC)
    return Lineup(f"g{day}{map_name}", f"s{day}", "t", 1, map_name, at, agents)


def book(*found: Lineup) -> AgentBook:
    out = AgentBook()
    for one in found:
        out.add(one)
    return out


def test_the_five_of_the_last_time_on_the_map_are_called() -> None:
    changed = FIVE | {"a": "neon"}
    found = book(lineup(1), lineup(2), lineup(3, changed), lineup(4, map_name="haven"))
    assert found.call("t", FIVE, "bind") == changed


def test_a_map_without_an_earlier_five_gets_no_call() -> None:
    assert book(lineup(1)).call("t", FIVE, "haven") == {}
    assert book(lineup(1)).call("other", FIVE, "bind") == {}


def test_a_new_player_takes_the_agent_left_over() -> None:
    called = book(lineup(1)).call("t", ["a", "b", "c", "d", "new"], "bind")
    assert called == {"a": "jett", "b": "omen", "c": "sova", "d": "cypher", "new": "raze"}


def test_two_new_players_split_the_rest_as_they_played_before() -> None:
    found = book(lineup(1))
    found.own["x"].update(["raze"])
    called = found.call("t", ["a", "b", "c", "x", "y"], "bind")
    assert (called["x"], called["y"]) == ("raze", "cypher")


def test_the_names_leave_out_what_team_mates_took() -> None:
    found = book(lineup(1), lineup(2, FIVE | {"a": "neon", "e": "yoru"}, "haven"))
    assert found.names("a", "bind", "jett", []) == ["jett", "neon"]
    assert found.names("a", "bind", "jett", ["jett"]) == ["neon"]


def test_the_last_time_on_the_map_says_how_long_ago_and_who_won() -> None:
    found = book(lineup(1)._replace(won=False), lineup(2, map_name="haven"))
    for day, recent in ((22, True), (23, False)):
        last = found.last_time(lineup(day), "bind")
        assert last is not None
        assert (last.days, last.won, last.recent) == (day - 1, False, recent)
    assert found.last_time(lineup(3), "icebox") is None


def test_a_map_of_the_same_day_is_not_known_yet() -> None:
    days = [lineup(1), lineup(1, map_name="haven"), lineup(2)]
    assert [len(b.last) for _, b in walk(days)] == [0, 0, 2]
