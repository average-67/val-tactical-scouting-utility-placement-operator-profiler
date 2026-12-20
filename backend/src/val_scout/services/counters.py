from typing import TYPE_CHECKING

from val_scout.core.counters import (
    FIRST_BAN_SHARE,
    MIN_ROUNDS,
    MIN_SERIES,
    OPERATOR_AGENT_SHARE,
    OPERATOR_HOLD_SHARE,
    SPOT_SHARE,
    UNTESTED,
    Claims,
    qualifies,
)
from val_scout.core.evidence import Evidence
from val_scout.schemas.accuracy import AccuracyOut
from val_scout.schemas.counters import Flag, FlagsOut
from val_scout.schemas.enums import AccuracyResult, CounterRule, Feature, FlagRule, Side
from val_scout.schemas.operator import OperatorOut
from val_scout.schemas.spots import SpotsOut
from val_scout.schemas.veto import VetoOut
from val_scout.services.spots.picks import is_strong

if TYPE_CHECKING:
    from collections.abc import Iterable

    from val_scout.dao.answers import Read


OPERATOR = "Operator"  # the subject of an operator_hold flag: no agent or map
THRESHOLDS = {
    FlagRule.operator_hold: OPERATOR_HOLD_SHARE,
    FlagRule.operator_agent: OPERATOR_AGENT_SHARE,
    FlagRule.spot: SPOT_SHARE,
    FlagRule.first_ban: FIRST_BAN_SHARE,
}


def suggest(rule: FlagRule, claims: Claims, **fields: object) -> Flag:
    evidence, test = claims.rules[CounterRule(rule)]
    return Flag.model_validate(
        {"why": rule, "threshold": THRESHOLDS[rule], "evidence": evidence, "test": test} | fields
    )


def operator_rules(out: OperatorOut, claims: Claims = UNTESTED) -> list[Flag]:
    found = []
    for side, sample in (
        (Side.attacker, out.hold.attacker),
        (Side.defender, out.hold.defender),
    ):
        if qualifies(sample, MIN_ROUNDS, OPERATOR_HOLD_SHARE):
            found.append(
                suggest(
                    FlagRule.operator_hold,
                    claims,
                    side=side,
                    subject=OPERATOR,
                    rate=sample,
                )
            )

    found.extend(
        suggest(
            FlagRule.operator_agent,
            claims,
            subject=agent.agent,
            rate=agent.held,
        )
        for agent in out.by_agent
        if qualifies(agent.held, MIN_ROUNDS, OPERATOR_AGENT_SHARE)
    )
    return found


def spot_rules(map_name: str, out: SpotsOut, claims: Claims = UNTESTED) -> list[Flag]:
    return [
        suggest(
            FlagRule.spot,
            claims,
            side=spot.side,
            map=map_name,
            subject=spot.ability,
            rate=spot.rounds,
            league=spot.league,
        )
        for spot in out.spots
        if is_strong(spot)
    ]


def _event_claim(claims: Claims) -> dict[str, object]:
    evidence, test = claims.first_ban_in_event
    return {"evidence": evidence, "test": test}


EVIDENCE = {
    AccuracyResult.holds_up: Evidence.repeats,
    AccuracyResult.record_only: Evidence.history,
    AccuracyResult.too_few_games: Evidence.untested,
}


def veto_rules(out: VetoOut, claims: Claims = UNTESTED, *, event: bool = False) -> list[Flag]:
    return [
        suggest(
            FlagRule.first_ban,
            claims,
            subject=map_entry.map,
            rate=map_entry.first_bans,
            **(_event_claim(claims) if event else {}),
        )
        for map_entry in out.maps
        if qualifies(map_entry.first_bans, MIN_SERIES, FIRST_BAN_SHARE)
    ]


# the evidence of each rule's test, read from the stored accuracy rows
def claims_of(accuracy: object) -> Claims:
    if accuracy is None:
        return UNTESTED
    tests = {r.kind.value: EVIDENCE[r.result] for r in AccuracyOut.model_validate(accuracy).rows}
    return Claims.of(lambda key: tests.get(key, Evidence.untested))


def compose(found: list[Flag]) -> list[Flag]:
    def sort_key(suggestion: Flag) -> tuple[float, str, str, str]:
        rate = suggestion.rate
        share = rate.x / rate.n if rate.n else 0.0
        return -share, str(suggestion.why), suggestion.map or "", suggestion.subject

    return sorted(found, key=sort_key)


READS = (Feature.overview, Feature.operator, Feature.veto, Feature.spots)


# Composed at request time from the stored answers of the window: nothing is counted anew. None
# when the window has no stored overview. `event`: the window is one event, the only window a first
# ban was tested to repeat in.
def from_answers(
    read: Read, maps: Iterable[str], claims: Claims = UNTESTED, *, event: bool = False
) -> FlagsOut | None:
    overview = read(Feature.overview, None)
    if overview is None:
        return None
    found: list[Flag] = []
    if (body := read(Feature.operator, None)) is not None:
        found += operator_rules(OperatorOut.model_validate(body), claims)
    if (body := read(Feature.veto, None)) is not None:
        found += veto_rules(VetoOut.model_validate(body), claims, event=event)
    for m in maps:
        if (body := read(Feature.spots, m)) is not None:
            found += spot_rules(m, SpotsOut.model_validate(body), claims)
    return FlagsOut(flags=compose(found))
