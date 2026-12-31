from typing import TYPE_CHECKING

import pytest

from val_scout.schemas.checks.evaluation import AgentsRecord, ReplayRecord
from val_scout.schemas.enums import VetoAction, VetoVerdict, VetoWho
from val_scout.schemas.matches.replay import ReplayAgent, ReplayOut
from val_scout.services.matches.replay import Replays

if TYPE_CHECKING:
    from collections.abc import Sequence


def _record(
    step: int,
    who: VetoWho,
    action: VetoAction,
    shown: list[str],
    played: list[str],
    *,
    key: str = "2025-01-02-a-b",
) -> ReplayRecord:
    return ReplayRecord(
        key=key,
        team="a",
        opponent="b",
        step=step,
        who=who,
        action=action,
        shown=shown,
        played=played,
        verdict=VetoVerdict.habit if shown else VetoVerdict.too_few,
    )


def _agents(key: str = "2025-01-03-a-b", number: int = 1) -> AgentsRecord:
    called = ReplayAgent(player="Ace", shown=["jett"], played="jett", hit=True)
    return AgentsRecord(
        key=key, team="a", opponent="b", game_number=number, map="bind", agents=[called]
    )


RECORDS = [
    _record(2, VetoWho.opponent, VetoAction.ban, ["bind", "split"], ["split"]),
    _record(1, VetoWho.team, VetoAction.ban, ["ascent"], ["ascent"]),
    _record(3, VetoWho.team, VetoAction.pick, [], ["lotus"]),
    _record(4, VetoWho.both, VetoAction.decider, ["haven"], ["haven"]),
]


def replayed(
    records: list[ReplayRecord], agents: Sequence[AgentsRecord] = (), team: str = "a"
) -> ReplayOut:
    found = Replays(records, agents)
    key = next(key for name, key in sorted(found.keys) if name == team)
    return found.find(team, key) or pytest.fail("no replay")


def test_the_running_count_follows_the_steps_with_a_named_map() -> None:
    found = replayed(RECORDS)
    assert [(s.step, s.hit, s.running.count, s.running.total) for s in found.steps] == [
        (1, True, 1, 1),
        (2, False, 1, 2),
        (3, None, 1, 2),
        (4, True, 2, 3),
    ]
    assert (found.hit.count, found.hit.total, found.date, found.opponent) == (
        2,
        3,
        "2025-01-02",
        "b",
    )


def test_the_opponent_sees_the_same_steps_from_the_other_side() -> None:
    mine, theirs = replayed(RECORDS), replayed(RECORDS, team="b")
    assert [s.who for s in theirs.steps] == [
        VetoWho.opponent,
        VetoWho.team,
        VetoWho.opponent,
        VetoWho.both,
    ]
    assert [s.hit for s in mine.steps] == [s.hit for s in theirs.steps]
    assert (theirs.opponent, theirs.hit) == ("a", mine.hit)


def test_the_keys_are_known() -> None:
    older = [_record(1, VetoWho.team, VetoAction.ban, ["ascent"], ["bind"], key="2025-01-01-a-b")]
    assert Replays([*RECORDS, *older], [_agents()]).keys == {
        ("a", "2025-01-02-a-b"),
        ("b", "2025-01-02-a-b"),
        ("a", "2025-01-01-a-b"),
        ("b", "2025-01-01-a-b"),
        ("a", "2025-01-03-a-b"),
    }


def test_a_step_names_its_kind_and_shows_a_list_that_is_empty_without_a_named_map() -> None:
    found = replayed(RECORDS)
    assert [(s.kind, s.shown) for s in found.steps] == [
        (VetoAction.ban, ["ascent"]),
        (VetoAction.ban, ["bind", "split"]),
        (VetoAction.pick, []),
        (VetoAction.decider, ["haven"]),
    ]


def test_the_agents_join_the_veto_of_their_team_in_play_order() -> None:
    agents = [_agents(RECORDS[0].key, 2), _agents(RECORDS[0].key, 1)]
    mine, theirs = (replayed(RECORDS, agents, team) for team in "ab")
    assert [m.game_number for m in mine.maps] == [1, 2]
    assert len(mine.steps) == 4
    assert theirs.maps == []


def test_a_series_without_a_veto_is_replayed_for_its_agents() -> None:
    one = replayed([], [_agents()])
    assert (one.date, one.opponent, one.steps, one.hit.total) == ("2025-01-03", "b", [], 0)
    assert [m.map for m in one.maps] == ["bind"]
