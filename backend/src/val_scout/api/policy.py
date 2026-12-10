from dataclasses import dataclass
from typing import TYPE_CHECKING

from val_scout.core.errors import InvalidInput, NotFound
from val_scout.core.windows import PATCHES
from val_scout.schemas.enums import ErrorCode

if TYPE_CHECKING:
    from val_scout.dao.catalog import Catalog


@dataclass(frozen=True)
class Filters:
    team: str
    window: str
    opponent: str | None = None
    map: str | None = None


@dataclass(frozen=True)
class Matchup:
    team: str
    window: str
    opponent: str


# the one place a request's team, opponent and window are checked
class RequestPolicy:
    def __init__(self, catalog: Catalog) -> None:
        self.catalog = catalog

    def team(self, team: str) -> str:
        if team not in self.catalog.slugs:
            raise NotFound(ErrorCode.team_not_found, team=team)
        return team

    def filters(
        self,
        team: str,
        window: str | None,
        opponent: str | None,
        map_name: str | None = None,
        *,
        meta: bool = False,
    ) -> Filters:
        self.team(team)
        if opponent is not None:
            if opponent == team:
                raise InvalidInput(ErrorCode.invalid_opponent, team=opponent)
            self.team(opponent)
        keys = [w.key for w in self.catalog.windows(team)]
        chosen = window or self._default(team, keys, opponent, meta=meta)
        if chosen not in keys:
            raise NotFound(ErrorCode.window_not_found, window=chosen)
        if self.catalog.games(team, chosen) == 0:
            raise NotFound(ErrorCode.no_games_in_window, team=team, window=chosen)
        if opponent and not self.catalog.shares_window(team, opponent, chosen):
            raise InvalidInput(ErrorCode.invalid_opponent, team=opponent)
        return Filters(team, chosen, opponent, map_name)

    # with no window: the latest season, or with `meta` (patch-driven answers) the meta window when
    # the opponent has it too
    def _default(self, team: str, keys: list[str], opponent: str | None, *, meta: bool) -> str:
        found = next((k for k in keys if k.startswith(PATCHES)), None) if meta else None
        if found and (opponent is None or self.catalog.shares_window(team, opponent, found)):
            return found
        return max((k for k in keys if k.isdigit()), key=int, default="all")

    def matchup(
        self, team: str, opponent: str, window: str | None = None, *, meta: bool = False
    ) -> Matchup:
        f = self.filters(team, window, opponent, meta=meta)
        return Matchup(f.team, f.window, opponent)
