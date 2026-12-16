from collections import Counter
from typing import TYPE_CHECKING

from val_scout.core.evidence import Evidence, Rate
from val_scout.core.review import (
    CARD_GAMES,
    CARD_NEW_ROUNDS,
    CARD_OLD_ROUNDS,
    CARD_SHARE,
    LINE_ROUNDS,
    LINE_SERIES,
    holds,
    passes_gate,
)
from val_scout.core.rules import CARD_HOLDS_TEST, CONCENTRATION_TEST
from val_scout.schemas.enums import Unit
from val_scout.schemas.spots import Check, Concentration

if TYPE_CHECKING:
    from val_scout.services.ledger import GameInfo
    from val_scout.services.spots.cluster import RoundKey
    from val_scout.services.spots.shares import TeamRounds


def _rounds(x: int, n: int) -> Rate:
    return Rate(x=x, n=n, unit=Unit.rounds)


def _concentration(hit: list[RoundKey], info: GameInfo) -> Concentration | None:
    by_series = Counter(info.series[g] for g, _, _ in hit if g in info.series)
    if len(hit) < LINE_ROUNDS or len(by_series) < LINE_SERIES:
        return None
    return Concentration(
        evidence=Evidence.history,
        test=CONCENTRATION_TEST,
        top=_rounds(max(by_series.values()), sum(by_series.values())),
        warn=not passes_gate(by_series),
    )


def _check(hit: list[RoundKey], played: TeamRounds, info: GameInfo) -> Check | None:
    games = Counter(g for g, _, _ in played.found.by_team.get(played.team, {}) if g in info.event)
    start = {g: info.event_start[info.event[g]] for g in games}
    if not start:
        return None
    newest = max(start.values())
    older = {g for g in games if start[g] < newest}
    n_old = sum(games[g] for g in older)
    n_new = sum(games[g] for g in games if g not in older)
    if len(older) < CARD_GAMES or n_old < CARD_OLD_ROUNDS or n_new < CARD_NEW_ROUNDS:
        return None
    x_old = sum(g in older for g, _, _ in hit)
    x_new = len(hit) - x_old
    if x_old < LINE_ROUNDS or x_old / n_old < CARD_SHARE:
        return None
    return Check(
        evidence=Evidence.history,
        test=CARD_HOLDS_TEST,
        older=_rounds(x_old, n_old),
        newer=_rounds(x_new, n_new),
        holds=holds(x_old / n_old, x_new / n_new),
    )


def annotate(
    hit: list[RoundKey], played: TeamRounds, info: GameInfo
) -> tuple[Concentration | None, Check | None]:
    return _concentration(hit, info), _check(hit, played, info)
