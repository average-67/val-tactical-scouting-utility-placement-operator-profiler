from collections import Counter
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.windows import ALL, META_MAPS, patch_key, patch_version
from val_scout.dao.reads.games import games_of
from val_scout.dao.store import kept

if TYPE_CHECKING:
    from collections.abc import Collection

    from val_scout.dao.reads.games import Game
    from val_scout.dao.store import Store


class TeamWindows(NamedTuple):
    seasons: Counter[str]
    events: Counter[str]
    patches: dict[str, int]
    ranges: frozenset[str]
    meta: str | None

    def __contains__(self, key: object) -> bool:
        return key == ALL or key in self.seasons or key in self.events or key in self.ranges

    @property
    def latest_season(self) -> str:
        return max(self.seasons, key=int, default=ALL)


def _in_order(found: Collection[str]) -> list[str]:
    return sorted(found, key=patch_version)


def _ranges(played: list[Game]) -> set[str]:
    scopes: dict[str, set[str]] = {}
    for g in played:
        for scope in ("", str(g.season), g.event_key) if g.patch else ():
            scopes.setdefault(scope, set()).add(g.patch or "")
    return {
        patch_key(first, last, scope)
        for scope, found in scopes.items()
        for patches in [_in_order(found)]
        for at, first in enumerate(patches)
        for last in patches[at:]
    }


def _meta(patches: dict[str, int]) -> str | None:
    maps = 0
    for first in reversed(patches):
        maps += patches[first]
        if maps >= META_MAPS:
            return patch_key(first, next(reversed(patches)))
    return None


@kept
def team_windows(store: Store, team: str, map_name: str | None = None) -> TeamWindows:
    played = [g for g in games_of(store)[team] if map_name in (None, g.map)]
    count = Counter(g.patch for g in played if g.patch)
    patches = {patch: count[patch] for patch in _in_order(count)}
    return TeamWindows(
        seasons=Counter(str(g.season) for g in played),
        events=Counter(g.event_key for g in played),
        patches=patches,
        ranges=frozenset(_ranges(played)),
        meta=_meta(patches),
    )
