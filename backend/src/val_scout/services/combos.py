from collections import Counter, defaultdict
from dataclasses import dataclass, field
from itertools import pairwise
from typing import TYPE_CHECKING

from val_scout.core.abilities import rule_kind
from val_scout.core.evidence import Share
from val_scout.core.rules import CHAIN_SECONDS, COMBO_SECONDS
from val_scout.dao.by_window import ByWindow
from val_scout.dao.run_cache import per_run
from val_scout.schemas.enums import ComboKind
from val_scout.schemas.maps import ComboRow
from val_scout.services import utility_stack

if TYPE_CHECKING:
    from collections.abc import Iterable

    from sqlalchemy import Connection

    from val_scout.services.utility_stack import Cast


@dataclass
class Combos:
    used: int = 0  # rounds with any utility cast (the tested rules' rounds)
    found: Counter[ComboKind] = field(default_factory=Counter)


def _near(times_a: list[float], times_b: list[float], within: float) -> bool:
    return any(abs(a - b) <= within for a in times_a for b in times_b)


# One round of a team: the casts are read as the research did (`rule_kind`); a combo is two casts
# of the kinds within COMBO_SECONDS of each other, a chain two flashes within CHAIN_SECONDS.
def combos_of(casts: Iterable[Cast]) -> set[ComboKind]:
    at: dict[str, list[float]] = defaultdict(list)
    for t, ability, slot in casts:
        at[rule_kind(ability, slot)].append(t)
    flash, wall, smoke = at["flash"], at["wall"], at["smoke"]
    found = set()
    if _near(flash, wall, COMBO_SECONDS):
        found.add(ComboKind.flash_wall)
    if _near(flash, smoke, COMBO_SECONDS):
        found.add(ComboKind.flash_smoke)
    if _near(wall, smoke, COMBO_SECONDS):
        found.add(ComboKind.wall_smoke)
    if {ComboKind.flash_wall, ComboKind.flash_smoke} & found:
        found.add(ComboKind.flash_combo)
    if any(b - a <= CHAIN_SECONDS for a, b in pairwise(flash)):
        found.add(ComboKind.flash_chain)
    return found


def _read(conn: Connection, map_name: str, windows: list[str]) -> dict[str, dict[str, Combos]]:
    out: dict[str, dict[str, Combos]] = {w: defaultdict(Combos) for w in windows}
    for team, window, casts in utility_stack.round_casts(conn, map_name, windows):
        if any(rule_kind(a, s) != "other" for _, a, s in casts):
            found = out[window][team]
            found.used += 1
            found.found.update(combos_of(casts))
    return out


combos = per_run(ByWindow(_read))


def prepare(conn: Connection, map_name: str, windows: set[str]) -> None:
    combos.prepare(conn, map_name, windows)


def build(conn: Connection, team: str, window: str, map_name: str) -> list[ComboRow]:
    found = combos(conn, map_name, window).get(team)
    if found is None:
        return []
    return [
        ComboRow(combo=c, rounds=Share(count=found.found[c], total=found.used)) for c in ComboKind
    ]
