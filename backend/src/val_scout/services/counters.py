from typing import TYPE_CHECKING

from val_scout.core.counters import (
    FIRST_BAN_SHARE,
    MIN_ROUNDS,
    MIN_SERIES,
    OPERATOR_AGENT_SHARE,
    OPERATOR_HOLD_SHARE,
    UNTESTED,
    Claims,
    qualifies,
)
from val_scout.core.evidence import Evidence, Share
from val_scout.schemas.enums import AccuracyKind, AccuracyResult, CounterRule, Side, Weapon
from val_scout.schemas.flags import Flag, FlagsOut
from val_scout.services.answers import HOLDS, OVERVIEW, PROTECT, VETO

if TYPE_CHECKING:
    from val_scout.schemas.accuracy import AccuracyOut
    from val_scout.schemas.operator import OperatorOut
    from val_scout.schemas.veto import ProtectOut, VetoOut
    from val_scout.services.answers import Answers
    from val_scout.services.slices import Slice

OPERATOR = "Operator"
PROTECT_KINDS = {
    CounterRule.best_win_rate: AccuracyKind.protect_best_win_rate,
    CounterRule.most_played: AccuracyKind.protect_most_played,
}


def _share(rate: Share) -> Share:
    return Share(count=rate.count, total=rate.total)


def _held(claim: tuple[Evidence, str | None]) -> bool:
    return claim[0] == Evidence.repeats


def operator_rules(out: OperatorOut, claims: Claims = UNTESTED) -> list[Flag]:
    found = []
    if _held(claims.rules[CounterRule.operator_hold]):
        found += [
            Flag(
                kind=AccuracyKind.operator_hold,
                subject=OPERATOR,
                side=side,
                count=sample.count,
                total=sample.total,
                league=None,
                value=None,
                league_value=None,
            )
            for side, sample in (
                (Side.attacker, out.hold.attacker),
                (Side.defender, out.hold.defender),
            )
            if qualifies(sample, MIN_ROUNDS, OPERATOR_HOLD_SHARE)
        ]
    if _held(claims.rules[CounterRule.operator_agent]):
        found += [
            Flag(
                kind=AccuracyKind.operator_agent,
                subject=agent.agent,
                side=None,
                count=agent.held.count,
                total=agent.held.total,
                league=None,
                value=None,
                league_value=None,
            )
            for agent in out.by_agent
            if qualifies(agent.held, MIN_ROUNDS, OPERATOR_AGENT_SHARE)
        ]
    return found


def veto_rules(out: VetoOut, claims: Claims = UNTESTED, *, event: bool = False) -> list[Flag]:
    if not (event and _held(claims.first_ban_in_event)):
        return []
    return [
        Flag(
            kind=AccuracyKind.first_ban_in_event,
            subject=map_entry.map,
            side=None,
            count=map_entry.first_bans.count,
            total=map_entry.first_bans.total,
            league=None,
            value=None,
            league_value=None,
        )
        for map_entry in out.maps
        if qualifies(map_entry.first_bans, MIN_SERIES, FIRST_BAN_SHARE)
    ]


def protect_rules(out: ProtectOut, claims: Claims = UNTESTED) -> list[Flag]:
    return [
        Flag(
            kind=PROTECT_KINDS[s.why],
            subject=s.subject,
            side=None,
            count=s.rate.count,
            total=s.rate.total,
            league=_share(s.league) if s.league else None,
            value=None,
            league_value=None,
        )
        for s in out.suggestions
        if s.why in PROTECT_KINDS and _held(claims.rules[s.why])
    ]


EVIDENCE = {
    AccuracyResult.holds_up: Evidence.repeats,
    AccuracyResult.record_only: Evidence.history,
    AccuracyResult.too_few_games: Evidence.untested,
}


def claims_of(accuracy: AccuracyOut | None) -> Claims:
    if accuracy is None:
        return UNTESTED
    tests = {r.kind.value: EVIDENCE[r.result] for r in accuracy.rows}
    return Claims.of(lambda key: tests.get(key, Evidence.untested))


def compose(found: list[Flag]) -> list[Flag]:
    def sort_key(flag: Flag) -> tuple[float, str, str, str]:
        share = flag.count / flag.total if flag.total else 0.0
        return -share, flag.kind, flag.side or "", flag.subject or ""

    return sorted(found, key=sort_key)


def build(
    answers: Answers, s: Slice, claims: Claims = UNTESTED, *, event: bool = False
) -> FlagsOut:
    answers.read(OVERVIEW, s)
    found: list[Flag] = []
    if operator := answers.find(HOLDS[Weapon.operator], s):
        found += operator_rules(operator, claims)
    if veto := answers.find(VETO, s):
        found += veto_rules(veto, claims, event=event)
    if protect := answers.find(PROTECT, s):
        found += protect_rules(protect, claims)
    return FlagsOut(flags=compose(found))
