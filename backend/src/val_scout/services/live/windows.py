from collections import Counter
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.windows import patch_ends, patch_version, scope_parts
from val_scout.dao.reads.games import games_of
from val_scout.dao.store import kept
from val_scout.schemas.catalog import WindowGames

if TYPE_CHECKING:
    from collections.abc import Callable, Iterable

    from val_scout.dao.reads.games import Game
    from val_scout.dao.store import Store


class TeamWindows(NamedTuple):
    seasons: list[WindowGames]
    events: list[WindowGames]
    patches: list[WindowGames]

    def has(self, key: str) -> bool:
        known = {w.value for w in (*self.seasons, *self.events)}
        ends = set(patch_ends(key) or ())
        return scope_parts(key) <= known and ends <= {w.value for w in self.patches}


def _counted(
    played: Iterable[Game], value: Callable[[Game], int | str | None]
) -> list[WindowGames]:
    every, detail = Counter[str](), Counter[str]()
    for g in played:
        if name := value(g):
            every[str(name)] += 1
            detail[str(name)] += g.detail
    return [WindowGames(value=v, games=n, detail=detail[v]) for v, n in every.items()]


def patches_of(played: Iterable[Game]) -> list[WindowGames]:
    found = _counted(played, lambda g: g.patch)
    return sorted(found, key=lambda w: patch_version(w.value), reverse=True)


@kept
def team_windows(store: Store, team: str, map_name: str | None = None) -> TeamWindows:
    played = [g for g in reversed(games_of(store)[team]) if map_name in (None, g.map)]
    return TeamWindows(
        seasons=_counted(played, lambda g: g.season),
        events=_counted(played, lambda g: g.event_key),
        patches=patches_of(played),
    )
