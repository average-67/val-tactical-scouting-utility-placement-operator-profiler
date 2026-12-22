from typing import TYPE_CHECKING, Annotated, NamedTuple

from fastapi import Depends, Request

from val_scout.api.params import (  # noqa: TC001 - FastAPI reads these annotations at runtime
    AbilityQuery,
    AgentQuery,
    HistoryHowCut,
    HistoryOpponent,
    HistoryWeapon,
    KindQuery,
    MapQuery,
    Opponent,
    PlayerQuery,
    RoleQuery,
    SheetOpponent,
    SideQuery,
    SliceOpponent,
    SpotQuery,
    Team,
    WindowKey,
)
from val_scout.api.policy import Filters as Scope
from val_scout.api.policy import Matchup, RequestPolicy, VetoPair
from val_scout.core.errors import InvalidInput, NotFound
from val_scout.core.windows import ALL
from val_scout.dao.answers import AnswerDao
from val_scout.dao.catalog import Catalog
from val_scout.schemas.enums import ErrorCode, HistoryHow, Weapon
from val_scout.services.cuts import RowCut
from val_scout.services.history import Who

if TYPE_CHECKING:
    from fastapi.dependencies.models import Dependant


def check_map(request: Request, name: str | None) -> None:
    if name and name not in get_catalog(request).maps():
        raise NotFound(ErrorCode.map_not_found, map=name)


# Filters narrow the maps or rows an answer counts; a route that cannot apply one says so instead
# of ignoring it.
FILTER_NAMES = frozenset(
    {
        "window",
        "map",
        "opponent",
        "side",
        "agent",
        "ability",
        "kind",
        "role",
        "player",
        "spot",
        "weapon",
        "how",
        "gone",
    }
)


def _query_names(dependant: Dependant) -> set[str]:
    names = {p.alias for p in dependant.query_params}
    return names.union(*(_query_names(d) for d in dependant.dependencies))


def only_applicable(request: Request) -> None:
    declared = _query_names(request.scope["route"].dependant)
    for name in sorted((FILTER_NAMES & request.query_params.keys()) - declared):
        raise InvalidInput(ErrorCode.invalid_request, field=name, reason="filter_not_applicable")


def get_catalog(request: Request) -> Catalog:
    return request.app.state.catalog


def get_policy(request: Request) -> RequestPolicy:
    return RequestPolicy(get_catalog(request))


def get_answers(request: Request) -> AnswerDao:
    return request.app.state.answers


Applicable = Depends(only_applicable)
Policy = Annotated[RequestPolicy, Depends(get_policy)]
CatalogDep = Annotated[Catalog, Depends(get_catalog)]
Answers = Annotated[AnswerDao, Depends(get_answers)]


# every team route has one default window: the meta window, as /filters names it
def window_filters(team: Team, policy: Policy, window: WindowKey = None) -> Scope:
    return policy.filters(team, window, None, meta=True)


def map_filters(
    request: Request,
    team: Team,
    policy: Policy,
    window: WindowKey = None,
    map_name: MapQuery = None,
) -> Scope:
    check_map(request, map_name)
    return policy.filters(team, window, None, map_name or None, meta=True)


# the detail pages (Operator, its timing, utility, spots) open on all games in scope, not the meta
# window: a patch window is often result-only data, with no round detail
def detail_map_filters(
    request: Request,
    team: Team,
    policy: Policy,
    window: WindowKey = None,
    map_name: MapQuery = None,
) -> Scope:
    check_map(request, map_name)
    return policy.filters(team, window, None, map_name or None)


# the history is read over all games and cut by the window; with no window that is every game
def history_filters(team: Team, policy: Policy, window: WindowKey = None) -> Scope:
    return policy.filters(team, window or ALL, None)


class HistoryCut(NamedTuple):
    opponent: str | None
    map: str | None
    who: Who


def history_who(
    agent: AgentQuery = None, how: HistoryHowCut = None, weapon: HistoryWeapon = None
) -> Who:
    if how and not agent:
        raise InvalidInput(ErrorCode.invalid_request, field="how", reason="agent_required")
    if weapon and how != HistoryHow.held:
        raise InvalidInput(ErrorCode.invalid_request, field="weapon", reason="held_required")
    return Who(agent, how, weapon or Weapon.operator)


# the cuts of the history: an opponent that exists and is not the team, a known map, an agent; a
# spot or an ability needs the map its row is on
def history_cut(
    request: Request,
    scope: Annotated[Scope, Depends(history_filters)],
    who: Annotated[Who, Depends(history_who)],
    opponent: HistoryOpponent = None,
    map_name: MapQuery = None,
) -> HistoryCut:
    check_map(request, map_name)
    if opponent:
        get_policy(request).pair(scope.team, opponent)
    return HistoryCut(opponent, map_name or None, who)


class HistoryRow(NamedTuple):
    spot: int | None
    ability: str | None


def history_row(
    map_name: MapQuery = None, spot: SpotQuery = None, ability: AbilityQuery = None
) -> HistoryRow:
    if (spot is not None or ability) and not map_name:
        raise InvalidInput(ErrorCode.map_required)
    return HistoryRow(spot, ability)


def matchup_filters(
    team: Team,
    opponent: Opponent,
    policy: Policy,
    window: WindowKey = None,
    map_name: MapQuery = None,
) -> Matchup:
    if map_name and map_name not in policy.catalog.maps():
        raise NotFound(ErrorCode.map_not_found, map=map_name)
    return policy.matchup(team, opponent, window, map_name or None, meta=True)


def sheet_filters(
    team: Team, policy: Policy, window: WindowKey = None, opponent: SheetOpponent = None
) -> Scope | Matchup:
    if opponent is None:
        return policy.filters(team, window, None, meta=True)
    return policy.matchup(team, opponent, window, meta=True)


def veto_pair_filters(
    team: Team, opponent: Opponent, policy: Policy, window: WindowKey = None
) -> VetoPair:
    return policy.veto_pair(team, opponent, window)


def opponent_map_filters(
    scope: Annotated[Scope, Depends(detail_map_filters)],
    policy: Policy,
    window: WindowKey = None,
    opponent: SliceOpponent = None,
) -> Scope:
    if not opponent:
        return scope
    return policy.filters(scope.team, window, opponent, scope.map)


def opponent_place_filters(scope: Annotated[Scope, Depends(opponent_map_filters)]) -> Scope:
    return place_filters(scope)


def map_place_filters(scope: Annotated[Scope, Depends(map_filters)]) -> Scope:
    return place_filters(scope)


def place_filters(scope: Scope) -> Scope:
    if not scope.map:
        raise InvalidInput(ErrorCode.map_required)
    return scope


# the row-subset queries: each route declares only the cuts it has rows for
def spots_cut(
    side: SideQuery = None,
    agent: AgentQuery = None,
    ability: AbilityQuery = None,
    player: PlayerQuery = None,
) -> RowCut:
    return RowCut(side=side, agent=agent, ability=ability, player=player)


def utility_cut(
    side: SideQuery = None,
    agent: AgentQuery = None,
    ability: AbilityQuery = None,
    kind: KindQuery = None,
    role: RoleQuery = None,
) -> RowCut:
    return RowCut(side=side, agent=agent, ability=ability, kind=kind, role=role)


def habits_cut(side: SideQuery = None) -> RowCut:
    return RowCut(side=side)


def side_cut(side: SideQuery = None) -> RowCut:
    return RowCut(side=side)


def holder_cut(agent: AgentQuery = None, player: PlayerQuery = None) -> RowCut:
    return RowCut(agent=agent, player=player)


SpotsCut = Annotated[RowCut, Depends(spots_cut)]
UtilityCut = Annotated[RowCut, Depends(utility_cut)]
HabitsCut = Annotated[RowCut, Depends(habits_cut)]
SideCut = Annotated[RowCut, Depends(side_cut)]
HolderCut = Annotated[RowCut, Depends(holder_cut)]
MatchupFilters = Annotated[Matchup, Depends(matchup_filters)]
SheetFilters = Annotated[Scope | Matchup, Depends(sheet_filters)]
VetoPairFilters = Annotated[VetoPair, Depends(veto_pair_filters)]
WindowFilters = Annotated[Scope, Depends(window_filters)]
HistoryFilters = Annotated[Scope, Depends(history_filters)]
HistoryCutFilter = Annotated[HistoryCut, Depends(history_cut)]
HistoryRowFilter = Annotated[HistoryRow, Depends(history_row)]
MapFilters = Annotated[Scope, Depends(map_filters)]
OpponentMapFilters = Annotated[Scope, Depends(opponent_map_filters)]
OpponentPlaceFilters = Annotated[Scope, Depends(opponent_place_filters)]
PlaceFilters = Annotated[Scope, Depends(map_place_filters)]
