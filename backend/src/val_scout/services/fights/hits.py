from collections import Counter
from typing import TYPE_CHECKING

from val_scout.core.map.floor import cell_at, inside
from val_scout.core.numbers.evidence import Share
from val_scout.dao.reads.events import utility_hits
from val_scout.schemas.enums import Side
from val_scout.schemas.map.maps import HitCell
from val_scout.services.matches.slices import games_in

if TYPE_CHECKING:
    from val_scout.dao.store import Store
    from val_scout.services.matches.slices import Slice
    from val_scout.services.utility.stack import CastRound


def build(store: Store, s: Slice, rounds: list[CastRound]) -> list[HitCell]:
    used = {(r.game, r.round, c.ability) for r in rounds for c in r.casts}
    totals = Counter((r.side, ability) for r in rounds for ability in {c.ability for c in r.casts})
    found = utility_hits(store, s.map or "")
    count = Counter(
        (side, ability, at)
        for g in games_in(store, s)
        for number, side, ability, at in {
            (h.round, h.side, h.ability, cell_at(h.u, h.v))
            for h in found.get((g.game, s.team), ())
            if inside(h.u, h.v) and (g.game, h.round, h.ability) in used
        }
    )
    return [
        HitCell(
            cell=at,
            side=Side(side),
            ability=ability,
            rounds=Share(count=n, total=totals[side, ability]),
        )
        for (side, ability, at), n in sorted(count.items())
    ]
