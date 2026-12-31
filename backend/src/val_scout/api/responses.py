from typing import Any

from val_scout.schemas.enums import ErrorCode
from val_scout.schemas.errors import ErrorOut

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


NOT_FOUND = problem(
    404,
    "unknown team or window; no game for it (`no_games_in_window`), games but none with round "
    "detail (`no_round_detail`) or a feature the data does not record for them "
    "(`not_recorded`: map vetoes exist only for some events; params team, window, feature); all "
    "also name the `map`, `opponent` and `weapon` (not the Operator) asked",
    ErrorCode.team_not_found,
    ErrorCode.window_not_found,
    ErrorCode.no_games_in_window,
    ErrorCode.no_round_detail,
    ErrorCode.not_recorded,
)
ERRORS = NOT_FOUND | problem(422, "invalid input", ErrorCode.invalid_request)
