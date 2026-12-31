from dataclasses import replace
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
from val_scout.api.policy import Pair, RequestPolicy
from val_scout.core.errors import InvalidInput
from val_scout.core.windows import ALL
from val_scout.schemas.enums import ErrorCode, HistoryHow, Weapon
from val_scout.services.live.dataset import Dataset
from val_scout.services.matches.history import Who
from val_scout.services.matches.slices import Slice
from val_scout.services.matchup.cuts import RowCut

if TYPE_CHECKING:
    from fastapi.dependencies.models import Dependant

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


def get_data(request: Request) -> Dataset:
    return request.app.state.live.current


Data = Annotated[Dataset, Depends(get_data)]


def get_policy(data: Data) -> RequestPolicy:
    return RequestPolicy(data.catalog)


Applicable = Depends(only_applicable)
Policy = Annotated[RequestPolicy, Depends(get_policy)]


def window_filters(team: Team, policy: Policy, window: WindowKey = None) -> Slice:
    return policy.filters(team, window, meta=True)


def map_filters(
    team: Team, policy: Policy, window: WindowKey = None, map_name: MapQuery = None
) -> Slice:
    return policy.filters(team, window, map_name=map_name, meta=True)


def opponent_map_filters(
    team: Team,
    policy: Policy,
    window: WindowKey = None,
    map_name: MapQuery = None,
    opponent: SliceOpponent = None,
) -> Slice:
    return policy.filters(team, window, opponent or None, map_name)


def opponent_place_filters(scope: Annotated[Slice, Depends(opponent_map_filters)]) -> Slice:
    if not scope.map:
        raise InvalidInput(ErrorCode.map_required)
    return scope


def history_who(
    agent: AgentQuery = None, how: HistoryHowCut = None, weapon: HistoryWeapon = None
) -> Who:
    if how and not agent:
        raise InvalidInput(ErrorCode.invalid_request, field="how", reason="agent_required")
    if weapon and how != HistoryHow.held:
        raise InvalidInput(ErrorCode.invalid_request, field="weapon", reason="held_required")
    return Who(agent, how, weapon or Weapon.operator)


def history_filters(
    team: Team,
    policy: Policy,
    window: WindowKey = None,
    map_name: MapQuery = None,
    opponent: HistoryOpponent = None,
) -> Slice:
    found = policy.filters(team, window or ALL, map_name=map_name)
    return replace(found, opponent=policy.other(team, opponent)) if opponent else found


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
) -> Pair:
    return policy.matchup(team, opponent, window, map_name)


def sheet_filters(
    team: Team, policy: Policy, window: WindowKey = None, opponent: SheetOpponent = None
) -> tuple[Slice, str | None]:
    found = policy.filters(team, window, opponent, meta=True)
    return Slice(team, found.window), opponent


def veto_pair_filters(
    team: Team, opponent: Opponent, policy: Policy, window: WindowKey = None
) -> Pair:
    return policy.veto_pair(team, opponent, window)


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
MatchupFilters = Annotated[Pair, Depends(matchup_filters)]
SheetFilters = Annotated[tuple[Slice, str | None], Depends(sheet_filters)]
VetoPairFilters = Annotated[Pair, Depends(veto_pair_filters)]
WindowFilters = Annotated[Slice, Depends(window_filters)]
MapFilters = Annotated[Slice, Depends(map_filters)]
OpponentMapFilters = Annotated[Slice, Depends(opponent_map_filters)]
OpponentPlaceFilters = Annotated[Slice, Depends(opponent_place_filters)]
HistoryFilters = Annotated[Slice, Depends(history_filters)]
HistoryWhoFilter = Annotated[Who, Depends(history_who)]
HistoryRowFilter = Annotated[HistoryRow, Depends(history_row)]
