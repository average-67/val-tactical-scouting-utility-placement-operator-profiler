from dataclasses import dataclass
from typing import TYPE_CHECKING

from val_scout.core.errors import InvalidInput, NotFound
from val_scout.core.windows import ALL
from val_scout.dao.answers import AnswerKey
from val_scout.schemas.enums import ErrorCode, OpponentReason

if TYPE_CHECKING:
    from val_scout.dao.catalog import Catalog


@dataclass(frozen=True)
class Filters:
    team: str
    window: str
    opponent: str | None = None
    map: str | None = None

    def key(self, feature: str) -> AnswerKey:
        return AnswerKey.of(
            feature, team=self.team, window=self.window, map=self.map, opponent=self.opponent
        )


@dataclass(frozen=True)
class Matchup:
    team: str
    window: str
    opponent: str
    map: str | None = None

    # a pair's opponent is no cut of the team's answers
    def key(self, feature: str) -> AnswerKey:
        return AnswerKey.of(feature, team=self.team, window=self.window)


@dataclass(frozen=True)
class VetoPair:
    team: str
    opponent: str
    team_window: str
    opponent_window: str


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
                raise InvalidInput(ErrorCode.same_team, team=opponent)
            self.team(opponent)
        keys = [w.key for w in self.catalog.windows(team)]
        chosen = self.catalog.canonical(
            team, window or self._default(team, keys, opponent, meta=meta)
        )
        if chosen not in keys:
            raise NotFound(ErrorCode.window_not_found, window=chosen)
        if self.catalog.games(team, chosen) == 0:
            raise NotFound(ErrorCode.no_games_in_window, team=team, window=chosen)
        if opponent and not self.catalog.shares_window(team, opponent, chosen):
            raise InvalidInput(
                ErrorCode.invalid_opponent,
                team=opponent,
                window=chosen,
                reason=OpponentReason.no_games_in_window,
            )
        return Filters(team, chosen, opponent, map_name)

    # with no window: all games in scope, or with `meta` (patch-driven answers) the meta window when
    # it has round detail and the opponent has it too, else the latest season; a meta window of
    # result-only maps would open the pages empty, so those teams open on all games
    def _default(self, team: str, keys: list[str], opponent: str | None, *, meta: bool) -> str:
        if not meta:
            return ALL
        found = self.catalog.meta_window(team)
        if found and not self.catalog.meta_has_detail(team):
            return ALL
        if found and (
            opponent is None
            or (
                self.catalog.shares_window(team, opponent, found)
                and self.catalog.window_has_detail(opponent, found)
            )
        ):
            return found
        return max((k for k in keys if k.isdigit()), key=int, default=ALL)

    def pair(self, team: str, opponent: str) -> tuple[str, str]:
        self.team(team)
        self.team(opponent)
        if opponent == team:
            raise InvalidInput(ErrorCode.same_team, team=opponent)
        return team, opponent

    # with no window each team is read in its own default window; with one, both in it
    def veto_pair(self, team: str, opponent: str, window: str | None = None) -> VetoPair:
        if window:
            f = self.matchup(team, opponent, window, meta=True)
            return VetoPair(team, opponent, f.window, f.window)
        self.team(team)
        if opponent == team:
            raise InvalidInput(ErrorCode.same_team, team=opponent)
        mine = self.filters(team, None, None, meta=True)
        theirs = self.filters(opponent, None, None, meta=True)
        return VetoPair(team, opponent, mine.window, theirs.window)

    def matchup(
        self,
        team: str,
        opponent: str,
        window: str | None = None,
        map_name: str | None = None,
        *,
        meta: bool = False,
    ) -> Matchup:
        f = self.filters(team, window, opponent, meta=meta)
        return Matchup(f.team, f.window, opponent, map_name)
