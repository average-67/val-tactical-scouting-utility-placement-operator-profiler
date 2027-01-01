from collections import Counter, defaultdict
from itertools import pairwise
from typing import TYPE_CHECKING

from val_scout.core.agents.abilities import rule_kind
from val_scout.core.numbers.evidence import Share
from val_scout.core.rules import CHAIN_SECONDS, COMBO_SECONDS
from val_scout.schemas.enums import ComboKind
from val_scout.schemas.map.maps import ComboRow

if TYPE_CHECKING:
    from collections.abc import Iterable

    from val_scout.dao.reads.events import Cast
    from val_scout.services.utility.stack import CastRound


def _near(first: list[float], second: list[float]) -> bool:
    return any(abs(a - b) <= COMBO_SECONDS for a in first for b in second)


def any_utility(made: Iterable[Cast]) -> bool:
    return any(rule_kind(c.ability, c.slot) != "other" for c in made)


def combos_of(made: Iterable[Cast]) -> set[ComboKind]:
    at: dict[str, list[float]] = defaultdict(list)
    for c in made:
        at[rule_kind(c.ability, c.slot)].append(c.t)
    flash, wall, smoke = at["flash"], at["wall"], at["smoke"]
    found = set()
    if _near(flash, wall):
        found |= {ComboKind.flash_wall, ComboKind.flash_combo}
    if _near(flash, smoke):
        found |= {ComboKind.flash_smoke, ComboKind.flash_combo}
    if _near(wall, smoke):
        found.add(ComboKind.wall_smoke)
    if any(b - a <= CHAIN_SECONDS for a, b in pairwise(flash)):
        found.add(ComboKind.flash_chain)
    return found


def build(rounds: list[CastRound]) -> list[ComboRow]:
    used = [r.used for r in rounds if any_utility(r.used)]
    found = Counter(combo for made in used for combo in combos_of(made))
    return [
        ComboRow(combo=combo, rounds=Share(count=found[combo], total=len(used)))
        for combo in ComboKind
        if used
    ]
