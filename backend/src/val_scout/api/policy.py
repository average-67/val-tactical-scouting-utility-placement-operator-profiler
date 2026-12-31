from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.errors import InvalidInput, NotFound
from val_scout.core.windows import ALL
from val_scout.schemas.enums import ErrorCode, OpponentReason
from val_scout.services.matches.slices import Slice

if TYPE_CHECKING:
    from val_scout.services.live.catalog import Catalog


class Pair(NamedTuple):
    team: Slice
    opponent: Slice


class RequestPolicy:
    def __init__(self, catalog: Catalog) -> None:
        self.catalog = catalog

    def team(self, team: str) -> str:
        if team not in self.catalog.slugs:
            raise NotFound(ErrorCode.team_not_found, team=team)
        return team

    def map(self, name: str | None) -> str | None:
        if name and name not in self.catalog.maps:
            raise NotFound(ErrorCode.map_not_found, map=name)
        return name or None

    def other(self, team: str, opponent: str) -> str:
        self.team(team)
        if opponent == team:
            raise InvalidInput(ErrorCode.same_team, team=opponent)
        return self.team(opponent)

    def filters(
        self,
        team: str,
        window: str | None,
        opponent: str | None = None,
        map_name: str | None = None,
        *,
        meta: bool = False,
    ) -> Slice:
        self.team(team)
        if opponent is not None:
            self.other(team, opponent)
        chosen = window or (self._default(team, opponent) if meta else ALL)
        if not self.catalog.has_window(team, chosen):
            raise NotFound(ErrorCode.window_not_found, window=chosen)
        if opponent is not None and not self.catalog.plays_in(opponent, chosen):
            raise InvalidInput(
                ErrorCode.invalid_opponent,
                team=opponent,
                window=chosen,
                reason=OpponentReason.no_games_in_window,
            )
        return Slice(team, chosen, self.map(map_name), opponent)

    def _default(self, team: str, opponent: str | None) -> str:
        meta = self.catalog.meta(team)
        if meta and not self.catalog.has_detail(team, meta):
            return ALL
        if meta and (opponent is None or self.catalog.has_detail(opponent, meta)):
            return meta
        return self.catalog.latest_season(team)

    def matchup(
        self, team: str, opponent: str, window: str | None = None, map_name: str | None = None
    ) -> Pair:
        found = self.filters(team, window, opponent, map_name, meta=True)
        return Pair(Slice(team, found.window, found.map), Slice(opponent, found.window, found.map))

    def veto_pair(self, team: str, opponent: str, window: str | None = None) -> Pair:
        if window:
            return self.matchup(team, opponent, window)
        self.other(team, opponent)
        return Pair(self.filters(team, None, meta=True), self.filters(opponent, None, meta=True))
