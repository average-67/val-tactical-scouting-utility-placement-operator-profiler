from collections import Counter
from typing import TYPE_CHECKING

from val_scout.core.agents.abilities import CLASSES, NOT_UTILITY, ULTIMATES, kind_of
from val_scout.dao.reads.abilities import casts_made, charges_left
from val_scout.dao.reads.events import loadouts
from val_scout.dao.store import kept
from val_scout.schemas.players import KindUse, UtilityUse
from val_scout.services.matches.slices import detail_games, own

if TYPE_CHECKING:
    from val_scout.dao.store import Store
    from val_scout.services.matches.slices import Counted, Pair, Slice

ULTIMATE = "ultimate"

type Use = tuple[int, str, bool]


@kept
def uses(store: Store) -> Counted[Use]:
    out: dict[Pair, Counter[Use]] = {}
    for pair, found in loadouts(store).items():
        out[pair] = Counter((r.player, ULTIMATE, True) for r in found if r.used_ultimate)
    for used, counts in ((True, casts_made(store)), (False, charges_left(store))):
        for pair, found in counts.items():
            for (player, ability), n in found.items():
                if ability in NOT_UTILITY or (used and ability in ULTIMATES):
                    continue
                kind = ULTIMATE if ability in ULTIMATES else kind_of(ability)
                out[pair][player, kind, used] += n
    return out


def _out(found: Counter[tuple[str, bool]], maps: int) -> UtilityUse:
    return UtilityUse(
        maps=maps,
        kinds=[
            KindUse(kind=k, used=found[k, True], unused=found[k, False])
            for k in CLASSES
            if found[k, True] or found[k, False]
        ],
    )


def whole_team(store: Store, s: Slice) -> UtilityUse | None:
    found: Counter[tuple[str, bool]] = Counter()
    for (_, kind, used), n in own(store, uses, s).items():
        found[kind, used] += n
    maps = len(detail_games(store, s))
    return _out(found, maps) if maps else None


def of_player(store: Store, s: Slice, player: int, maps: int) -> UtilityUse | None:
    found = Counter(
        {(kind, used): n for (p, kind, used), n in own(store, uses, s).items() if p == player}
    )
    return _out(found, maps) if maps else None
