from typing import Annotated, Any

from fastapi import Depends, Query, Request, Response
from fastapi import Path as PathParam
from pydantic_core import to_json

from val_scout.api.policy import Filters as Scope
from val_scout.api.policy import Matchup, RequestPolicy, VetoPair
from val_scout.core.errors import InvalidInput, NotFound
from val_scout.dao.answers import AnswerDao
from val_scout.dao.catalog import Catalog
from val_scout.schemas.common import Scoped, ScopeOut
from val_scout.schemas.enums import ErrorCode, Weapon
from val_scout.schemas.errors import ErrorOut

# Free text is bounded: a bad value gives 422, never a long echo or a database error.
Team = Annotated[
    str,
    PathParam(
        max_length=40,
        description="Team slug from /api/teams, e.g. cloud9. Unknown: 404.",
        examples=["cloud9"],
    ),
]
WindowKey = Annotated[
    str | None,
    Query(
        max_length=60,
        description="One window: all, a season year (2025), an event slug or a patch range "
        "(`patches-11.04-11.09`, `2025~patches-11.04-11.09`, `<event>~patches-11.04-11.09`), "
        "exactly as listed in `windows` of /api/teams/{team}/filters. Unset: the `meta` window "
        "of /filters when the team (and the opponent) has it, else the team's latest season; "
        "`scope.window` of the answer says which. Unknown: 404. The same parameter as the LoL "
        "app.",
        examples=["2025"],
    ),
]
MapQuery = Annotated[
    str | None,
    Query(
        alias="map",
        max_length=40,
        description="Map name from /api/maps; unset for all maps. Unknown: 404.",
        examples=["lotus"],
    ),
]
WeaponQuery = Annotated[
    Weapon,
    Query(
        description="The weapon the answer counts: the Operator (default), Outlaw, Marshal, "
        "Odin or Judge. Held at the end of the buy phase; the thin ones (Marshal, Odin, Judge) "
        "are often hidden.",
    ),
]
Opponent = Annotated[
    str,
    Query(
        max_length=40,
        description="The other team's slug from /api/teams, usually our own team: required. "
        "Unknown: 404; the team itself or a team without the window: 422.",
        examples=["cloud9"],
    ),
]


SheetOpponent = Annotated[
    str | None,
    Query(
        max_length=40,
        description="The other team's slug from /api/teams: adds the counters aimed at it. "
        "Unset: the sheet without them. Unknown: 404; the team itself, a team without the "
        "window or a Last N window: 422.",
        examples=["cloud9"],
    ),
]


SliceOpponent = Annotated[
    str | None,
    Query(
        max_length=40,
        description="The other team's slug from /api/teams: the answer counts only the maps the "
        "team played against it, in `all`, a season or the meta window, on a map where they met "
        "2+ times in one event; `opponent_maps` of /filters lists them with their maps. Unset: "
        "every opponent. Unknown: 404; the team itself or a team without the window: 422; no "
        "such slice stored: 404 `no_games_in_window` with `opponent` in its params.",
        examples=["cloud9"],
    ),
]


def check_map(request: Request, name: str | None) -> None:
    if name and name not in get_catalog(request).maps():
        raise NotFound(ErrorCode.map_not_found, map=name)


def get_catalog(request: Request) -> Catalog:
    return request.app.state.catalog


def get_policy(request: Request) -> RequestPolicy:
    return RequestPolicy(get_catalog(request))


def get_answers(request: Request) -> AnswerDao:
    return request.app.state.answers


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


def matchup_filters(
    team: Team, opponent: Opponent, policy: Policy, window: WindowKey = None
) -> Matchup:
    return policy.matchup(team, opponent, window, meta=True)


# the sheet: a pair with an opponent, the team alone without one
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
    scope: Annotated[Scope, Depends(map_filters)],
    policy: Policy,
    window: WindowKey = None,
    opponent: SliceOpponent = None,
) -> Scope:
    if not opponent:
        return scope
    # the default window is resolved again with the opponent: it falls back to the season when the
    # opponent lacks the meta window
    return policy.filters(scope.team, window, opponent, scope.map, meta=True)


def opponent_place_filters(scope: Annotated[Scope, Depends(opponent_map_filters)]) -> Scope:
    return place_filters(scope)


def place_filters(scope: Annotated[Scope, Depends(map_filters)]) -> Scope:
    if not scope.map:
        raise InvalidInput(ErrorCode.map_required)
    return scope


MatchupFilters = Annotated[Matchup, Depends(matchup_filters)]
SheetFilters = Annotated[Scope | Matchup, Depends(sheet_filters)]
VetoPairFilters = Annotated[VetoPair, Depends(veto_pair_filters)]
WindowFilters = Annotated[Scope, Depends(window_filters)]
MapFilters = Annotated[Scope, Depends(map_filters)]
PlaceFilters = Annotated[Scope, Depends(place_filters)]
OpponentMapFilters = Annotated[Scope, Depends(opponent_map_filters)]
OpponentPlaceFilters = Annotated[Scope, Depends(opponent_place_filters)]


# the params each code carries, as the docs show them; a code not listed carries none
EXAMPLE_PARAMS: dict[ErrorCode, dict[str, str | int]] = {
    ErrorCode.team_not_found: {"team": "team-slug"},
    ErrorCode.window_not_found: {"window": "2025"},
    ErrorCode.no_games_in_window: {"team": "team-slug", "window": "2025", "map": "lotus"},
    ErrorCode.below_privacy_floor: {"team": "team-slug", "window": "2025", "feature": "players"},
    ErrorCode.not_recorded: {"team": "team-slug", "window": "2025", "feature": "veto"},
    ErrorCode.map_not_found: {"map": "ascent"},
    ErrorCode.invalid_opponent: {"team": "team-slug", "window": "last-10", "reason": "last_window"},
    ErrorCode.invalid_request: {"field": "map", "reason": "string_too_long"},
}


def problem(status: int, description: str, *examples: ErrorCode) -> dict[int | str, dict[str, Any]]:
    shown = {
        c.value: {"value": {"code": c.value, "params": EXAMPLE_PARAMS.get(c, {})}} for c in examples
    }
    return {
        status: {
            "model": ErrorOut,
            "description": description,
            "content": {"application/json": {"examples": shown}},
        }
    }


GATES = problem(
    401,
    "VAL_SCOUT_PASSWORD is set and HTTP Basic is missing or wrong",
    ErrorCode.unauthorized,
) | problem(
    429,
    "more than the rate limit (300 requests a minute by default) from one client",
    ErrorCode.rate_limited,
)


def reply(model: object) -> Response:
    # one JSON encoding, not two: the model goes straight to bytes
    return Response(to_json(model), media_type="application/json")


NOT_FOUND = problem(
    404,
    "unknown team or window; nothing stored for it (`no_games_in_window`: no unit of 2+ maps) or "
    "too few games to publish (`below_privacy_floor`: one vetoed series; params team, window, "
    "feature) or the data records no such feature for this team in this window "
    "(`not_recorded`: map vetoes exist only for some events; params team, window, feature); all "
    "also name the `map`, `opponent` and `weapon` (not the Operator) asked",
    ErrorCode.team_not_found,
    ErrorCode.window_not_found,
    ErrorCode.no_games_in_window,
    ErrorCode.below_privacy_floor,
    ErrorCode.not_recorded,
)
ERRORS = NOT_FOUND | problem(422, "invalid input", ErrorCode.invalid_request)


def scope(catalog: CatalogDep, f: Scope | Matchup) -> ScopeOut:
    m, opponent = (f.map, f.opponent) if isinstance(f, Scope) else (None, None)
    return ScopeOut(
        window=f.window,
        maps=catalog.maps_in(f.team, f.window, m, opponent),
        map=m,
        opponent=opponent,
    )


# a stored answer (or one composed from them) with what it counted
def scoped(model: type[Scoped], body: object, catalog: CatalogDep, f: Scope | Matchup) -> Response:
    found = body if isinstance(body, Scoped) else model.model_validate(body)
    return reply(found.model_copy(update={"scope": scope(catalog, f)}))
