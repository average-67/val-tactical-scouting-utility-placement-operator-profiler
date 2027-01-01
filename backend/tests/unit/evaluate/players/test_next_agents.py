from datetime import UTC, datetime

from val_scout.core.rules import NEXT_AGENT_TEST, NEXT_FIVE_TEST
from val_scout.evaluate.players.next_agents import by_last, notes, replayed, scores, trials
from val_scout.services.players.next_agents import Lineup

FIVE = {1: "jett", 2: "omen", 3: "sova", 4: "cypher", 5: "raze"}
SWAP = FIVE | {1: "raze", 5: "jett"}
NEON = FIVE | {1: "neon"}
HANDLES = dict(zip(FIVE, "ABCDE", strict=True))


def lineup(month: int, day: int, agents: dict[int, str], year: int = 2026) -> Lineup:
    at = datetime(year, month, day, tzinfo=UTC)
    number = 100 * month + day
    return Lineup(number, number, "t", 1, "bind", at, agents)


FOUND = trials([lineup(1, d, x) for d, x in ((1, FIVE), (2, FIVE), (3, NEON), (4, NEON))], HANDLES)


def test_the_call_and_the_guess_are_scored_on_the_same_tries() -> None:
    counted = scores(FOUND[-1:])
    assert counted[NEXT_FIVE_TEST] == {104: [1, 1, 0, 1]}
    assert counted[NEXT_AGENT_TEST] == {104: [5, 5, 4, 5]}


def test_a_five_counts_whoever_plays_which_agent() -> None:
    found = scores(trials([lineup(1, 1, FIVE), lineup(1, 2, SWAP)], HANDLES))
    assert found[NEXT_FIVE_TEST][102][:2] == [1, 1]
    assert found[NEXT_AGENT_TEST][102][:2] == [3, 5]


def test_maps_of_every_season_are_counted() -> None:
    old = trials([lineup(1, 1, FIVE, 2025), lineup(1, 2, FIVE, 2025)], HANDLES)
    assert len(old) == 1
    assert {n.key: n.hit.total for n in notes(old) if n.hit} == {"next_agent": 5, "next_five": 1}
    assert {n.key: n.hit.total for n in notes(FOUND) if n.hit} == {"next_agent": 15, "next_five": 3}


def test_the_calls_are_split_by_the_last_time_on_the_map() -> None:
    played = [
        lineup(1, 1, FIVE)._replace(won=True),
        lineup(1, 2, NEON)._replace(won=False),
        lineup(6, 1, FIVE),
        lineup(6, 2, FIVE),
    ]
    assert [
        (x.recent, x.won, x.first.count, x.two.count, x.first.total)
        for x in by_last(trials(played, HANDLES))
    ] == [(True, True, 4, 4, 5), (False, False, 4, 5, 5)]


def test_the_replay_asks_by_name_and_drops_what_was_taken() -> None:
    first, *_, last = replayed(FOUND[1], HANDLES)
    assert (first.player, first.shown[0], first.played, first.hit) == ("A", "jett", "neon", False)
    assert (last.player, last.shown, last.hit) == ("E", ["raze"], True)
