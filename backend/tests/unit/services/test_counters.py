from types import SimpleNamespace
from typing import TYPE_CHECKING, cast

import pytest

from support.holders import block
from val_scout.core.counters import MIN_ROUNDS, MIN_SERIES, Claims
from val_scout.core.errors import NotFound
from val_scout.core.evidence import Evidence, Share
from val_scout.schemas.common import Suggestion
from val_scout.schemas.enums import (
    AccuracyKind,
    CounterRule,
    ErrorCode,
    Side,
    SuggestionAction,
)
from val_scout.schemas.flags import Flag
from val_scout.schemas.operator import AgentHold, BySide, OperatorOut
from val_scout.schemas.veto import ProtectOut, VetoMap, VetoOut
from val_scout.services import counters
from val_scout.services.slices import Slice

if TYPE_CHECKING:
    from val_scout.services.answers import Answers, Topic


def rate(x: int, n: int) -> Share:
    return Share(count=x, total=n)


def operator_out(
    hold: Share, held: Share | None = None, defender: Share | None = None
) -> OperatorOut:
    return OperatorOut(
        hold=BySide(attacker=hold, defender=defender or rate(0, 0)),
        by_buy={},
        main_holder=None,
        changes_hands=rate(0, 0),
        pickups=rate(0, 0),
        won_with=rate(0, 0),
        won_without=rate(0, 0),
        opening_duels=rate(0, 0),
        league_opening_duels=rate(0, 0),
        gun_buys=None,
        league_hold=BySide(attacker=rate(0, 0), defender=rate(0, 0)),
        league_gun_buys=BySide(attacker=rate(0, 0), defender=rate(0, 0)),
        league_won_with=rate(0, 0),
        league_won_without=rate(0, 0),
        by_map=[],
        by_agent=[]
        if held is None
        else [AgentHold(agent="jett", **block(held.count, held.total, held))],
    )


def veto_out(first_bans: Share) -> VetoOut:
    return VetoOut(
        maps=[
            VetoMap(
                map="Ascent",
                bans=rate(0, first_bans.total),
                picks=rate(0, first_bans.total),
                first_bans=first_bans,
                decider=rate(0, first_bans.total),
            )
        ],
        after=[],
        usual=[],
    )


HELD = Claims.of(lambda _: Evidence.repeats)


@pytest.mark.parametrize(
    ("evidence", "expected"),
    [
        (rate(2, 10), 0),
        (rate(3, 10), 1),
        (rate(0, 0), 0),
        (rate(MIN_ROUNDS - 1, MIN_ROUNDS - 1), 0),
    ],
)
def test_operator_hold_threshold_cases(evidence: Share, expected: int) -> None:
    found = counters.operator_rules(operator_out(evidence), HELD)

    assert len(found) == expected
    if expected:
        assert [(f.kind, f.subject, f.side, f.count, f.total) for f in found] == [
            (AccuracyKind.operator_hold, "Operator", Side.attacker, evidence.count, evidence.total)
        ]


def test_operator_hold_includes_both_sides() -> None:
    out = operator_out(rate(3, 10), defender=rate(3, 10))

    assert [finding.side for finding in counters.operator_rules(out, HELD)] == [
        Side.attacker,
        Side.defender,
    ]


@pytest.mark.parametrize(
    ("evidence", "expected"),
    [
        (rate(2, 10), 0),
        (rate(3, 10), 1),
        (rate(0, 0), 0),
        (rate(MIN_ROUNDS - 1, MIN_ROUNDS - 1), 0),
    ],
)
def test_operator_agent_threshold_cases(evidence: Share, expected: int) -> None:
    found = counters.operator_rules(operator_out(rate(0, 10), evidence), HELD)

    assert len(found) == expected
    if expected:
        assert [(f.kind, f.subject, f.side, f.count, f.total) for f in found] == [
            (AccuracyKind.operator_agent, "jett", None, evidence.count, evidence.total)
        ]


@pytest.mark.parametrize(
    ("evidence", "expected"),
    [
        (rate(1, MIN_SERIES), 0),
        (rate(2, MIN_SERIES), 1),
        (rate(0, 0), 0),
        (rate(MIN_SERIES - 1, MIN_SERIES - 1), 0),
    ],
)
def test_first_ban_threshold_cases(evidence: Share, expected: int) -> None:
    found = counters.veto_rules(veto_out(evidence), HELD, event=True)

    assert len(found) == expected
    if expected:
        assert [(f.kind, f.subject, f.count, f.total) for f in found] == [
            (AccuracyKind.first_ban_in_event, "Ascent", evidence.count, evidence.total)
        ]


def test_a_call_that_did_not_hold_up_is_no_flag() -> None:
    none = Claims.of(lambda _: Evidence.history)
    assert counters.operator_rules(operator_out(rate(3, 10), rate(3, 10)), none) == []
    ban = veto_out(rate(3, MIN_SERIES))
    assert counters.veto_rules(ban, none, event=True) == []
    assert counters.veto_rules(ban, HELD, event=False) == []
    assert len(counters.veto_rules(ban, HELD, event=True)) == 1


def flag(
    kind: AccuracyKind, subject: str, count: int, total: int, side: Side | None = None
) -> Flag:
    return Flag(
        kind=kind,
        subject=subject,
        side=side,
        count=count,
        total=total,
        league=None,
        value=None,
        league_value=None,
    )


def test_compose_orders_by_share_then_kind_side_and_subject() -> None:
    ban = AccuracyKind.first_ban_in_event
    composed = counters.compose(
        [
            flag(ban, "Split", 2, 4),
            flag(AccuracyKind.operator_hold, "Operator", 7, 10, Side.attacker),
            flag(ban, "Haven", 2, 4),
            flag(ban, "Bind", 2, 4),
        ]
    )

    assert [(f.kind, f.subject) for f in composed] == [
        (AccuracyKind.operator_hold, "Operator"),
        (ban, "Bind"),
        (ban, "Haven"),
        (ban, "Split"),
    ]


def protect_out() -> ProtectOut:
    def row(why: CounterRule, subject: str) -> Suggestion:
        return Suggestion(
            subject=subject,
            action=SuggestionAction.ban,
            rate=rate(3, 5),
            league=rate(10, 40),
            why=why,
        )

    return ProtectOut(
        suggestions=[
            row(CounterRule.best_win_rate, "Lotus"),
            row(CounterRule.most_played, "Bind"),
        ]
    )


def test_protect_rows_that_held_up_are_flags() -> None:
    claims = Claims.of(
        lambda key: Evidence.repeats if key == "protect_best_win_rate" else Evidence.history
    )
    found = counters.protect_rules(protect_out(), claims)
    assert [(f.kind, f.subject, f.count, f.total, f.league) for f in found] == [
        (AccuracyKind.protect_best_win_rate, "Lotus", 3, 5, Share(count=10, total=40))
    ]


def answers(**found: object) -> Answers:
    def read(topic: Topic, _: Slice) -> object:
        if topic.name not in found:
            raise NotFound(ErrorCode.no_games_in_window)
        return found[topic.name]

    def find(topic: Topic, _: Slice) -> object:
        return found.get(topic.name)

    return cast("Answers", SimpleNamespace(read=read, find=find))


SLICE = Slice("a", "all")


def only(*held: str) -> Claims:
    return Claims.of(lambda key: Evidence.repeats if key in held else Evidence.history)


def test_no_overview_no_flags_answer() -> None:
    with pytest.raises(NotFound):
        counters.build(answers(operator=operator_out(rate(8, 10))), SLICE, HELD)


def test_flags_come_from_the_answers_that_exist() -> None:
    found = answers(overview=object(), protect=protect_out())
    out = counters.build(found, SLICE, only("protect_best_win_rate"))
    assert [f.kind for f in out.flags] == [AccuracyKind.protect_best_win_rate]


def test_the_claims_come_from_the_tests_and_the_rest_is_history() -> None:
    claims = Claims.of(
        lambda key: Evidence.repeats if key.startswith("operator") else Evidence.history
    )
    assert claims.rules[CounterRule.operator_hold] == (Evidence.repeats, "operator_hold")
    assert claims.rules[CounterRule.operator_agent] == (Evidence.repeats, "operator_agent")
    assert claims.rules[CounterRule.best_win_rate][0] == Evidence.history
    assert claims.first_ban_in_event == (Evidence.history, "first_ban_in_event")


def test_a_flag_follows_the_result_of_its_accuracy_row() -> None:
    found = answers(overview=object(), operator=operator_out(rate(3, 10), rate(3, 10)))
    out = counters.build(found, SLICE, only("operator_hold"))
    assert [f.kind for f in out.flags] == [AccuracyKind.operator_hold]
