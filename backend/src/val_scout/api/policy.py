from dataclasses import dataclass
from typing import TYPE_CHECKING

from val_scout.core.errors import InvalidInput, NotFound
from val_scout.schemas.enums import ErrorCode

if TYPE_CHECKING:
    from val_scout.dao.catalog import Catalog


@dataclass(frozen=True)
class Filters:
    team: str
    window: str
    opponent: str | None = None
    map: str | None = None


# a request with its other team, always set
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
    ) -> Filters:
        self.team(team)
        if opponent is not None:
            if opponent == team:
                raise InvalidInput(ErrorCode.invalid_opponent, team=opponent)
            self.team(opponent)
        keys = [w.key for w in self.catalog.windows(team)]
        chosen = window or max((k for k in keys if k.isdigit()), key=int, default="all")
        if chosen not in keys:
            raise NotFound(ErrorCode.window_not_found, window=chosen)
        if self.catalog.games(team, chosen) == 0:
            raise NotFound(ErrorCode.no_games_in_window, team=team, window=chosen)
        if opponent and not self.catalog.shares_window(team, opponent, chosen):
            raise InvalidInput(ErrorCode.invalid_opponent, team=opponent)
        return Filters(team, chosen, opponent, map_name)

    def matchup(self, team: str, opponent: str, window: str | None = None) -> Matchup:
        f = self.filters(team, window, opponent)
        return Matchup(f.team, f.window, opponent)
