from typing import TYPE_CHECKING

from val_scout.dao.reads.evaluation import units
from val_scout.schemas.enums import Side
from val_scout.services.rounds.habits import counts

if TYPE_CHECKING:
    from collections.abc import Iterator

    from val_scout.dao.reads.evaluation import Hits, Unit
    from val_scout.dao.store import Store
    from val_scout.schemas.enums import HabitKey


def by_side(store: Store, key: HabitKey) -> Iterator[tuple[Unit, Side, Hits]]:
    found = counts(store)
    for unit in units(store):
        for side in Side:
            mine = found.get(unit.pair, {})
            if total := mine.get((side, key, False), 0):
                yield unit, side, (mine.get((side, key, True), 0), total)


def by_unit(store: Store, key: HabitKey, side: Side | None = None) -> dict[Unit, Hits]:
    out: dict[Unit, Hits] = {}
    for unit, played, (x, n) in by_side(store, key):
        if side in {None, played}:
            had_x, had_n = out.get(unit, (0, 0))
            out[unit] = (had_x + x, had_n + n)
    return out
