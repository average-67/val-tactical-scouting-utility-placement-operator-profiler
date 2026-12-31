from typing import TYPE_CHECKING

from val_scout.core.numbers.evidence import THIN
from val_scout.schemas.enums import Side

if TYPE_CHECKING:
    from val_scout.core.map.points import Point
    from val_scout.schemas.map.spots import Spot

COUNTERS = 3
DEFAULTS = 3


def is_setup(early_x: int, early_n: int) -> bool:
    return 2 * early_x > early_n


def counter_spots(located: list[tuple[Spot, Point]]) -> list[tuple[Spot, Point]]:
    found = [(s, at) for s, at in located if s.side == Side.defender and s.rounds.total >= THIN]
    found.sort(key=lambda p: (-p[0].rounds.count, p[0].cell, p[0].ability))
    seen: set[tuple[int, str]] = set()
    out = []
    for s, at in found:
        if (s.cell, s.ability) not in seen:
            seen.add((s.cell, s.ability))
            out.append((s, at))
    return out[:COUNTERS]


def defaults(spots: list[Spot]) -> list[Spot]:
    found = [s for s in spots if is_setup(s.early.count, s.early.total)]
    return sorted(found, key=lambda s: (-s.rounds.count, s.side, s.cell, s.ability))[:DEFAULTS]
