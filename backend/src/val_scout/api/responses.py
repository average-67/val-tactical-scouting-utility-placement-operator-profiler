from dataclasses import asdict
from typing import TYPE_CHECKING, Any

from fastapi import Response
from pydantic_core import to_json

from val_scout.api.policy import Filters as Scope
from val_scout.api.policy import Matchup
from val_scout.schemas.enums import ErrorCode
from val_scout.schemas.errors import ErrorOut
from val_scout.schemas.scope import Scoped, ScopeOut

if TYPE_CHECKING:
    from val_scout.api.deps import CatalogDep
    from val_scout.services.cuts import RowCut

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


def scope(catalog: CatalogDep, f: Scope | Matchup, cut: RowCut | None = None) -> ScopeOut:
    m = f.map if isinstance(f, Scope) else None
    return ScopeOut(
        window=f.window,
        played=catalog.maps_in(f.team, f.window, m, f.opponent if isinstance(f, Scope) else None),
        map=m,
        opponent=f.opponent,
        **(asdict(cut) if cut else {}),
    )


# a stored answer (or one composed from them) with what it counted, and the cut it was read with;
# a cut that changes the count (an Operator holder's maps) sets `scope.played` on the answer
def scoped(
    model: type[Scoped],
    body: object,
    catalog: CatalogDep,
    f: Scope | Matchup,
    cut: RowCut | None = None,
) -> Response:
    found = body if isinstance(body, Scoped) else model.model_validate(body)
    counted = scope(catalog, f, cut)
    if found.scope.played:
        counted = counted.model_copy(update={"played": found.scope.played})
    return reply(found.model_copy(update={"scope": counted}))
