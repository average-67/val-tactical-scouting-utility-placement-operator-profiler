from val_scout.schemas.enums import VetoAction, VetoVerdict, VetoWho
from val_scout.schemas.evaluation import AgentsRecord, ReplayRecord
from val_scout.schemas.replay import ReplayAgent
from val_scout.services import replay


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


def test_the_running_count_follows_the_steps_with_a_named_map() -> None:
    found = replay.build(RECORDS, [])["a"].series[0]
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
    mine, theirs = (
        replay.build(RECORDS, [])["a"].series[0],
        replay.build(RECORDS, [])["b"].series[0],
    )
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
    assert replay.keys(replay.build([*RECORDS, *older], [_agents()])) == {
        ("a", "2025-01-02-a-b"),
        ("b", "2025-01-02-a-b"),
        ("a", "2025-01-01-a-b"),
        ("b", "2025-01-01-a-b"),
        ("a", "2025-01-03-a-b"),
    }


def test_a_step_names_its_kind_and_shows_a_list_that_is_empty_without_a_named_map() -> None:
    found = replay.build(RECORDS, [])["a"].series[0]
    assert [(s.kind, s.shown) for s in found.steps] == [
        (VetoAction.ban, ["ascent"]),
        (VetoAction.ban, ["bind", "split"]),  # split was played: a later name is no hit
        (VetoAction.pick, []),
        (VetoAction.decider, ["haven"]),
    ]


def test_the_agents_join_the_veto_of_their_team_in_play_order() -> None:
    found = replay.build(RECORDS, [_agents(RECORDS[0].key, 2), _agents(RECORDS[0].key, 1)])
    assert [m.game_number for m in found["a"].series[0].maps] == [1, 2]
    assert len(found["a"].series[0].steps) == 4
    assert found["b"].series[0].maps == []


def test_a_series_without_a_veto_is_replayed_for_its_agents() -> None:
    one = replay.build([], [_agents()])["a"].series[0]
    assert (one.date, one.opponent, one.steps, one.hit.total) == ("2025-01-03", "b", [], 0)
    assert [m.map for m in one.maps] == ["bind"]
