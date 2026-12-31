from collections import Counter
from math import hypot
from typing import TYPE_CHECKING

from val_scout.core.map import callouts
from val_scout.core.map.floor import cell_at, inside
from val_scout.core.map.minimaps import MINIMAPS
from val_scout.core.numbers.evidence import Share
from val_scout.core.numbers.order import ranked
from val_scout.core.rules import LURK_ALIVE, LURK_CM, LURK_WINDOWS
from val_scout.dao.reads.events import stands
from val_scout.dao.reads.games import games_by_id
from val_scout.dao.store import kept
from val_scout.schemas.enums import Side
from val_scout.schemas.players import Lurk
from val_scout.services.fights.fight_rounds import by_round
from val_scout.services.matches.slices import own

if TYPE_CHECKING:
    from collections.abc import Iterator, Mapping, Sequence

    from val_scout.dao.reads.events import Stand
    from val_scout.dao.store import Store
    from val_scout.services.matches.slices import Counted, Pair, Slice

type Place = tuple[str, str]
type Spot = tuple[float, float]
type Seen = tuple[int, bool, Place | None]


def _far(alive: Mapping[int, Spot], limit: float) -> Iterator[int]:
    n = len(alive) - 1
    all_u, all_v = sum(u for u, _ in alive.values()), sum(v for _, v in alive.values())
    for player, (u, v) in alive.items():
        if hypot(u - (all_u - u) / n, v - (all_v - v) / n) > limit:
            yield player


def _round(name: str, attackers: Sequence[Stand]) -> Iterator[Seen]:
    limit = LURK_CM * MINIMAPS[name].x_mult
    lurked: dict[int, Place | None] = {}
    sampled: set[int] = set()
    for second in LURK_WINDOWS:
        alive = {a.player: at for a in attackers if (at := a.at(second))[0] == at[0]}
        if len(alive) < LURK_ALIVE:
            continue
        sampled |= alive.keys()
        for player in _far(alive, limit):
            if player not in lurked:
                at = alive[player]
                where = callouts.near(name, cell_at(*at)) if inside(*at) else None
                lurked[player] = (name, where) if where else None
    for player in sampled:
        yield player, player in lurked, lurked.get(player)


@kept
def lurks(store: Store) -> Counted[Seen]:
    out: dict[Pair, Counter[Seen]] = {}
    for (game, team), found in stands(store).items():
        name = games_by_id(store)[game].map
        counted = out[game, team] = Counter()
        for attackers in by_round(s for s in found if s.side == Side.attacker).values():
            counted.update(_round(name, attackers))
    return out


def build(store: Store, s: Slice, player: int) -> Lurk | None:
    found = {key: n for key, n in own(store, lurks, s).items() if key[0] == player}
    if not found:
        return None
    places: Counter[Place] = Counter()
    for (_, _, where), n in found.items():
        if where:
            places[where] += n
    top = ranked(places, 1)
    return Lurk(
        rounds=Share(
            count=sum(n for (_, far, _), n in found.items() if far), total=sum(found.values())
        ),
        map=top[0][0][0] if top else None,
        callout=top[0][0][1] if top else None,
    )
