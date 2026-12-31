from collections import Counter
from typing import TYPE_CHECKING

from val_scout.core.numbers.evidence import Share
from val_scout.dao.reads.events import kills, loadouts
from val_scout.dao.store import kept
from val_scout.schemas.enums import Weapon
from val_scout.services.matches.slices import league, own

if TYPE_CHECKING:
    from val_scout.dao.store import Store
    from val_scout.services.matches.slices import Counted, Pair, Slice

type Seen = tuple[int, bool]


@kept
def operator_rounds(store: Store) -> Counted[Seen]:
    out: dict[Pair, Counter[Seen]] = {}
    for (game, team), found in loadouts(store).items():
        held = [(r.round, r.player) for r in found if r.weapon == Weapon.operator]
        if held:
            killed = {(k.round, k.victim) for k in kills(store).get(game, ())}
            out[game, team] = Counter((who[1], who not in killed) for who in held)
    return out


def _survived(found: Counter[Seen], player: int | None = None) -> Share:
    mine = {key: n for key, n in found.items() if player in {None, key[0]}}
    return Share(count=sum(n for (_, lived), n in mine.items() if lived), total=sum(mine.values()))


def operator_survival(store: Store, s: Slice, player: int) -> tuple[Share, Share | None] | None:
    mine = _survived(own(store, operator_rounds, s), player)
    others = _survived(league(store, operator_rounds, s))
    return (mine, others if others.total else None) if mine.total else None
