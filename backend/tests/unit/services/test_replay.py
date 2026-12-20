from val_scout.schemas.enums import VetoAction, VetoVerdict, VetoWho
from val_scout.schemas.evaluation import ReplayRecord
from val_scout.services import replay


def _record(
    step: int,
    who: VetoWho,
    action: VetoAction,
    shown: str | None,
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
        verdict=VetoVerdict.history if shown else VetoVerdict.too_few,
    )


RECORDS = [
    _record(2, VetoWho.opponent, VetoAction.ban, "bind", ["split"]),
    _record(1, VetoWho.team, VetoAction.ban, "ascent", ["ascent"]),
    _record(3, VetoWho.team, VetoAction.pick, None, ["lotus"]),
    _record(4, VetoWho.both, VetoAction.decider, "haven", ["haven"]),
]


def test_the_running_count_follows_the_steps_with_a_named_map() -> None:
    found = replay.build(RECORDS)["a"].series[0]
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
    mine, theirs = replay.build(RECORDS)["a"].series[0], replay.build(RECORDS)["b"].series[0]
    assert [s.who for s in theirs.steps] == [
        VetoWho.opponent,
        VetoWho.team,
        VetoWho.opponent,
        VetoWho.both,
    ]
    assert [s.hit for s in mine.steps] == [s.hit for s in theirs.steps]
    assert (theirs.opponent, theirs.hit) == ("a", mine.hit)


def test_the_index_lists_the_newest_series_first_and_the_keys_are_known() -> None:
    older = [_record(1, VetoWho.team, VetoAction.ban, "ascent", ["bind"], key="2025-01-01-a-b")]
    stored = replay.build([*RECORDS, *older])["a"]
    assert [(e.key, e.hit.count, e.hit.total) for e in replay.index(stored).matches] == [
        ("2025-01-02-a-b", 2, 3),
        ("2025-01-01-a-b", 0, 1),
    ]
    assert replay.keys([*RECORDS, *older]) == {"2025-01-02-a-b", "2025-01-01-a-b"}


def test_a_step_names_its_kind_and_shows_a_list_that_is_empty_without_a_named_map() -> None:
    found = replay.build(RECORDS)["a"].series[0]
    assert [(s.kind, s.shown) for s in found.steps] == [
        (VetoAction.ban, ["ascent"]),
        (VetoAction.ban, ["bind"]),
        (VetoAction.pick, []),
        (VetoAction.decider, ["haven"]),
    ]
