from collections import Counter
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.callouts import near
from val_scout.core.evidence import Share
from val_scout.core.floor import cell_at, inside
from val_scout.core.rules import SIDES
from val_scout.schemas.enums import Side
from val_scout.schemas.maps import AnyCell, UtilityLayer
from val_scout.services import combos, hits, utility_stack
from val_scout.services.layers import layer

if TYPE_CHECKING:
    from val_scout.dao.store import Store
    from val_scout.services.slices import Slice
    from val_scout.services.utility_stack import CastRound

COLUMNS = ["cell", "side", "ability", "callout", "rounds", "total", "count"]


class Spot(NamedTuple):
    cell: int
    side: str
    ability: str


def _cells(r: CastRound) -> Counter[Spot]:
    return Counter(Spot(cell_at(c.u, c.v), r.side, c.ability) for c in r.casts if inside(c.u, c.v))


def build(store: Store, s: Slice) -> UtilityLayer | None:
    map_name = s.map or ""
    played, totals = utility_stack.cast_rounds(store, s), utility_stack.side_totals(store, s)
    count, rounds, anything = Counter[Spot](), Counter[Spot](), Counter[tuple[int, str]]()
    for r in played:
        cells = _cells(r)
        count += cells
        rounds.update(cells.keys())
        anything.update({(spot.cell, spot.side) for spot in cells})
    if not count:
        return None
    abilities = sorted({spot.ability for spot in count})
    callouts = sorted({near(map_name, spot.cell) or "" for spot in count})
    rows = [
        [
            spot.cell,
            SIDES.index(spot.side),
            abilities.index(spot.ability),
            callouts.index(near(map_name, spot.cell) or ""),
            rounds[spot],
            totals[spot.side],
            n,
        ]
        for spot, n in count.items()
    ]
    return UtilityLayer(
        **layer(map_name, COLUMNS, rows, ability=abilities, callout=callouts),
        hits=hits.build(store, s, played),
        cells_any=[
            AnyCell(cell=cell, side=Side(side), rounds=Share(count=n, total=totals[side]))
            for (cell, side), n in sorted(anything.items())
        ],
        by_time=utility_stack.by_time(played, totals.total()),
        smoke_by=utility_stack.smoke_by(played, totals.total()),
        combos=combos.build(played),
        stacked=utility_stack.stacked(played, totals, map_name),
        stacked_rounds=utility_stack.stacked_rounds(played, totals),
    )
