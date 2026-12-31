from collections import Counter
from typing import TYPE_CHECKING

from val_scout.core.numbers.evidence import Share
from val_scout.core.numbers.review import (
    CARD_GAMES,
    CARD_NEW_ROUNDS,
    CARD_OLD_ROUNDS,
    CARD_SHARE,
    LINE_ROUNDS,
    LINE_SERIES,
    holds,
    passes_gate,
)
from val_scout.dao.reads.games import games_by_id
from val_scout.schemas.map.spots import Check, Concentration
from val_scout.services.matches.ledger import by_newest_event

if TYPE_CHECKING:
    from val_scout.dao.store import Store
    from val_scout.services.spots.find import Found


def concentration(store: Store, found: Found) -> Concentration | None:
    by_series = Counter(games_by_id(store)[game].series for game, _, _ in found.hits)
    if len(found.hits) < LINE_ROUNDS or len(by_series) < LINE_SERIES:
        return None
    return Concentration(
        top=Share(count=max(by_series.values()), total=by_series.total()),
        warn=not passes_gate(by_series),
    )


def check(store: Store, found: Found) -> Check | None:
    rounds = found.played.per_game()
    older, newer = by_newest_event(store, rounds.keys())
    n_old, n_new = sum(rounds[g] for g in older), sum(rounds[g] for g in newer)
    if len(older) < CARD_GAMES or n_old < CARD_OLD_ROUNDS or n_new < CARD_NEW_ROUNDS:
        return None
    x_old = sum(game in older for game, _, _ in found.hits)
    x_new = sum(game in newer for game, _, _ in found.hits)
    if x_old < LINE_ROUNDS or x_old / n_old < CARD_SHARE:
        return None
    return Check(
        older=Share(count=x_old, total=n_old),
        newer=Share(count=x_new, total=n_new),
        holds=holds(x_old / n_old, x_new / n_new),
    )
