from fastapi import APIRouter

from val_scout.api.deps import Applicable, Data, MapFilters
from val_scout.api.responses import problem
from val_scout.core.errors import NotFound
from val_scout.schemas.catalog import FiltersOut, HealthOut, PlayerPlacesOut, TeamEntry
from val_scout.schemas.checks.accuracy import AccuracyOut
from val_scout.schemas.enums import ErrorCode

NO_DATA = problem(404, "no evaluation was saved yet", ErrorCode.not_found)


def router() -> APIRouter:
    api = APIRouter(prefix="/api", tags=["data"])

    @api.get(
        "/health",
        summary="Check the API",
        description="Before anything else: whether the API has data, the data cut (the latest "
        "event in the data, a window label, never a date) and how many maps and teams it holds.",
    )
    def health(data: Data) -> HealthOut:
        return data.catalog.health()

    @api.get(
        "/teams",
        summary="List the teams",
        description="Pick the opponent to scout. Lists every team in the data with its map "
        "record, series record (count/total series) and league, most maps first; send `slug` "
        "back as "
        "{team} in every team route.\n\n"
        "`games` counts the latest `season`, `all_games` and `series` every valid map; the league "
        "is the one of the team's latest event.",
    )
    def teams(data: Data) -> list[TeamEntry]:
        return data.catalog.teams

    @api.get(
        "/players",
        summary="List the players' countries and regions",
        description="Put a flag next to a player and filter players by where they are from: each "
        "handle's country and region. Show the source with the flags.",
    )
    def player_places(data: Data) -> PlayerPlacesOut:
        return data.catalog.places

    @api.get(
        "/maps",
        summary="List the maps",
        description="Fill the map picker: every map played in the data, by name. Send a "
        "name back as `map` or {map_name}.",
    )
    def maps(data: Data) -> list[str]:
        return data.catalog.maps

    @api.get(
        "/accuracy",
        summary="Show how often each call the app makes came true",
        description="Decision: how far to trust each call, and which numbers are only a record.\n\n"
        "One row per call the app makes (`kind`): how often it came true on games its rule "
        "never saw (`ours`, count of total), how often a plain guess did on the same tries "
        "(`guess`), `better` and `result` (`holds_up`: the call is a flag, `record_only`: "
        "shown as what happened, `too_few_games`). `habits` give the result per habit and side. "
        "`history_only` lists the served numbers that are a record and never a forecast. A flag "
        "has the `kind` of its row. The method is in docs/evaluation.md.",
        responses=NO_DATA,
    )
    def accuracy(data: Data) -> AccuracyOut:
        if data.accuracy is None:
            raise NotFound(ErrorCode.not_found, path="/api/accuracy")
        return data.accuracy

    return api


def scoped() -> APIRouter:
    api = APIRouter(prefix="/api/teams/{team}", tags=["data"], dependencies=[Applicable])

    @api.get(
        "/filters",
        summary="List the filter values a team has",
        description="Build the filter menus: the `seasons` and `events` (`window` values), the "
        "`patches` and the patch-range `window` keys they make (`ranges`), the `maps`, "
        "the `agents` and `players` and the `opponents` the team has, each "
        "with the number of maps behind it; with `map`, the values on that map alone; a map "
        "without data gives empty lists.\n\n"
        "Show the maps next to each value so a coach does not pick a window of 1 map.\n\n"
        "`window` (default: the meta window with round detail, else the latest season, as every "
        "team route) picks the window `maps` and `opponents` are listed for; with `map`, the "
        "opponents the team met "
        "on that map, with their maps there. Game filters (`window`, `map`, `opponent`) narrow "
        "the maps behind an answer; row filters (`side`, `agent`, `ability`, `player`) narrow "
        "its rows; a row filter a route cannot apply is 422.",
        responses=problem(
            404,
            "unknown team or map",
            ErrorCode.team_not_found,
            ErrorCode.map_not_found,
            ErrorCode.window_not_found,
        ),
    )
    def filter_values(f: MapFilters, data: Data) -> FiltersOut:
        return data.catalog.filter_values(f)

    return api
