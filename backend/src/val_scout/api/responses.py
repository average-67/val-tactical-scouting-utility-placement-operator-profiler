from typing import TYPE_CHECKING, Any

from fastapi import Response
from pydantic_core import to_json

from val_scout.api.policy import Filters as Scope
from val_scout.api.policy import Matchup
from val_scout.core.errors import NotFound
from val_scout.schemas.enums import ErrorCode, Feature
from val_scout.schemas.errors import ErrorOut
from val_scout.schemas.window import Windowed

if TYPE_CHECKING:
    from val_scout.api.deps import CatalogDep

# the params each code carries, as the docs show them; a code not listed carries none
EXAMPLE_PARAMS: dict[ErrorCode, dict[str, str | int]] = {
    ErrorCode.team_not_found: {"team": "team-slug"},
    ErrorCode.window_not_found: {"window": "2025"},
    ErrorCode.no_games_in_window: {"team": "team-slug", "window": "2025", "map": "lotus"},
    ErrorCode.no_round_detail: {"team": "team-slug", "window": "2025", "feature": "operator"},
    ErrorCode.not_recorded: {"team": "team-slug", "window": "2025", "feature": "veto"},
    ErrorCode.map_not_found: {"map": "ascent"},
    ErrorCode.invalid_opponent: {
        "team": "team-slug",
        "window": "2025",
        "reason": "no_games_in_window",
    },
    ErrorCode.same_team: {"team": "team-slug"},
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
    "more than the rate limit (1200 requests a minute by default) from one client",
    ErrorCode.rate_limited,
)


def reply(model: object) -> Response:
    # one JSON encoding, not two: the model goes straight to bytes
    return Response(to_json(model), media_type="application/json")


NOT_FOUND = problem(
    404,
    "unknown team or window; nothing stored for it (`no_games_in_window`) or the data records no "
    "such feature for this team in this window "
    "(`not_recorded`: map vetoes exist only for some events; params team, window, feature); all "
    "also name the `map`, `opponent` and `weapon` (not the Operator) asked",
    ErrorCode.team_not_found,
    ErrorCode.window_not_found,
    ErrorCode.no_games_in_window,
    ErrorCode.not_recorded,
)
ERRORS = NOT_FOUND | problem(422, "invalid input", ErrorCode.invalid_request)


# a stored answer (or one composed from them) with the window it counted and the team's maps in it
def scoped(
    model: type[Windowed],
    body: object,
    catalog: CatalogDep,
    f: Scope | Matchup,
    *,
    detail: Feature | None = None,
) -> Response:
    found = body if isinstance(body, Windowed) else model.model_validate(body)
    m = f.map if isinstance(f, Scope) else None
    opponent = f.opponent if isinstance(f, Scope) else None
    games = catalog.maps_in(f.team, f.window, m, opponent)
    # a detail feature on a map counts the maps with round detail; result-only maps have none
    if detail and m and not opponent:
        games = catalog.maps_in(f.team, f.window, m, detail=True)
        if not games:
            raise NotFound(
                ErrorCode.no_round_detail, team=f.team, window=f.window, feature=detail, map=m
            )
    return reply(
        found.model_copy(update={"window": catalog.window(f.team, f.window), "games": games})
    )
