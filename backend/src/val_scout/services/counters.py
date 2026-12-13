from typing import TYPE_CHECKING

from val_scout.core.counters import (
    ECO_WIN_SHARE,
    FIRST_BAN_SHARE,
    MIN_ROUNDS,
    MIN_SERIES,
    OPERATOR_AGENT_SHARE,
    OPERATOR_HOLD_SHARE,
    SPOT_LEAGUE_GAP,
    SPOT_SHARE,
)
from val_scout.core.floor import MIN_GAMES
from val_scout.schemas.counters import Suggestion, SuggestionsOut
from val_scout.schemas.enums import BuyKind, CounterRule, Feature, Side
from val_scout.schemas.operator import OperatorOut
from val_scout.schemas.overview import OverviewOut
from val_scout.schemas.spots import SpotsOut
from val_scout.schemas.veto import VetoOut

if TYPE_CHECKING:
    from collections.abc import Callable, Iterable

    from val_scout.core.evidence import Rate


def _qualifies(evidence: Rate, minimum: int, threshold: float) -> bool:
    return not evidence.hidden and evidence.n >= minimum and evidence.x / evidence.n >= threshold


# no league sample: nothing to be above (the spots answer never calls it a habit either)
def _above_league(own: Rate, league: Rate) -> bool:
    if league.hidden or league.n == 0:
        return False
    return round(own.x / own.n - league.x / league.n, 9) >= SPOT_LEAGUE_GAP


def operator_rules(out: OperatorOut) -> list[Suggestion]:
    found = []
    for side, evidence in (
        (Side.attacker, out.hold.attacker),
        (Side.defender, out.hold.defender),
    ):
        if _qualifies(evidence, MIN_ROUNDS, OPERATOR_HOLD_SHARE):
            found.append(
                Suggestion(
                    rule=CounterRule.operator_hold,
                    side=side,
                    map=None,
                    subject=None,
                    evidence=evidence,
                    threshold=OPERATOR_HOLD_SHARE,
                )
            )

    found.extend(
        Suggestion(
            rule=CounterRule.operator_agent,
            side=None,
            map=None,
            subject=agent.agent,
            evidence=agent.held,
            threshold=OPERATOR_AGENT_SHARE,
        )
        for agent in out.by_agent
        if _qualifies(agent.held, MIN_ROUNDS, OPERATOR_AGENT_SHARE)
    )
    return found


def spot_rules(map_name: str, out: SpotsOut) -> list[Suggestion]:
    return [
        Suggestion(
            rule=CounterRule.spot,
            side=spot.side,
            map=map_name,
            subject=spot.ability,
            evidence=spot.rounds,
            threshold=SPOT_SHARE,
        )
        for spot in out.spots
        if _qualifies(spot.rounds, MIN_ROUNDS, SPOT_SHARE)
        and spot.maps.x >= MIN_GAMES
        and _above_league(spot.rounds, spot.league)
    ]


def veto_rules(out: VetoOut) -> list[Suggestion]:
    return [
        Suggestion(
            rule=CounterRule.first_ban,
            side=None,
            map=None,
            subject=map_entry.map,
            evidence=map_entry.first_bans,
            threshold=FIRST_BAN_SHARE,
        )
        for map_entry in out.maps
        if _qualifies(map_entry.first_bans, MIN_SERIES, FIRST_BAN_SHARE)
    ]


def buy_rules(out: OverviewOut) -> list[Suggestion]:
    return [
        Suggestion(
            rule=CounterRule.eco_threat,
            side=None,
            map=None,
            subject="eco",
            evidence=record.won,
            threshold=ECO_WIN_SHARE,
        )
        for record in out.economy
        if record.buy == BuyKind.eco and _qualifies(record.won, MIN_ROUNDS, ECO_WIN_SHARE)
    ]


def compose(found: list[Suggestion]) -> list[Suggestion]:
    def sort_key(suggestion: Suggestion) -> tuple[float, CounterRule, str, str]:
        evidence = suggestion.evidence
        share = evidence.x / evidence.n if evidence.n else 0.0
        return -share, suggestion.rule, suggestion.map or "", suggestion.subject or ""

    return sorted(found, key=sort_key)


type Read = Callable[[Feature, str | None], object]


READS = (Feature.overview, Feature.operator, Feature.veto, Feature.spots)


# Composed at request time from the stored answers of the window: nothing is counted anew. None
# when the window has no stored overview.
def from_answers(read: Read, maps: Iterable[str], window: str) -> SuggestionsOut | None:
    overview = read(Feature.overview, None)
    if overview is None:
        return None
    found = buy_rules(OverviewOut.model_validate(overview))
    if (body := read(Feature.operator, None)) is not None:
        found += operator_rules(OperatorOut.model_validate(body))
    if (body := read(Feature.veto, None)) is not None:
        found += veto_rules(VetoOut.model_validate(body))
    for m in maps:
        if (body := read(Feature.spots, m)) is not None:
            found += spot_rules(m, SpotsOut.model_validate(body))
    return SuggestionsOut(window=window, suggestions=compose(found))
