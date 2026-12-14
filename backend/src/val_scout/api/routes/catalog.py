from typing import Annotated

from fastapi import APIRouter, Request, Response
from fastapi import Path as PathParam

from val_scout.api.deps import Answers, CatalogDep, Policy, check_map
from val_scout.api.params import MapQuery, Team, WindowKey
from val_scout.api.responses import problem, reply
from val_scout.core.errors import NotFound
from val_scout.schemas.enums import ErrorCode, Feature
from val_scout.schemas.maps import OutlineOut
from val_scout.schemas.reference import ReferenceOut
from val_scout.schemas.team import Filters, HealthOut, TeamEntry

NO_DATA = problem(404, "the export stored no reference", ErrorCode.not_found)

MapName = Annotated[
    str,
    PathParam(max_length=40, description="Map name from /api/maps.", examples=["lotus"]),
]


def router() -> APIRouter:
    api = APIRouter(prefix="/api", tags=["data"])

    @api.get(
        "/health",
        response_model=HealthOut,
        summary="Check the API",
        description="Before anything else: whether the API has data, the data cut (the latest "
        "event in the data, a window label, never a date), how many maps and teams it publishes "
        "and the export version.",
    )
    def health(catalog: CatalogDep) -> Response:
        return reply(catalog.health())

    @api.get(
        "/teams",
        response_model=list[TeamEntry],
        summary="List the teams",
        description="Pick the opponent to scout. Lists every team in the data with its map "
        "record, series record (x/n series) and league, most maps first; send `slug` back as "
        "{team} in every team route.\n\n"
        "Maps, wins and series count the published units only (a team on a map in an event "
        "with 2+ maps); the league is the one of the team's latest event.",
    )
    def teams(catalog: CatalogDep) -> Response:
        return reply(catalog.teams())

    @api.get(
        "/maps",
        response_model=list[str],
        summary="List the maps",
        description="Fill the map picker: every map with a published answer, by name. Send a "
        "name back as `map` or {map_name}.",
    )
    def maps(catalog: CatalogDep) -> Response:
        return reply(catalog.maps())

    @api.get(
        "/maps/{map_name}/outline",
        response_model=OutlineOut,
        summary="Draw a map from the data",
        description="Draw the map under every position in the app, without Riot map art.\n\n"
        "Every cast and kill position on the map, all teams and all games, is counted in a "
        "96 x 96 grid whose box is the 0.1% to 99.9% range plus a 5% margin. Spawns are the "
        "median cast position in the 40 s before the round starts, per side; plant sites are "
        "the centres of the plant positions (k-means, 3 on Haven and Lotus, else 2, with 5+ "
        "plants per site). It describes the map, not a team, so no filter applies. The team map "
        "layers (`/maps/utility`, `/operator/timing`, `/spots`) count cells of a 20 x 20 grid "
        "over the same box: its 0..1 frame. Built from the published games; cells and labels "
        "need n >= 8, labels sit on 500 cm cell centres.",
        responses=problem(404, "unknown map", ErrorCode.map_not_found)
        | problem(422, "map_name longer than 40 characters", ErrorCode.invalid_request),
    )
    def outline(map_name: MapName, catalog: CatalogDep) -> Response:
        return reply(catalog.outline(map_name))

    @api.get(
        "/reference",
        response_model=ReferenceOut,
        summary="Show what the repeat tests showed, the league Operator figure and label codes",
        description="Decision: how far to trust each habit and the Operator answers.\n\n"
        "Per test (`tests`, keyed by `key`, the value of every `test` field) whether a team's "
        "earlier games predict its later ones (repeats) or not (history), with the range the "
        "tests measured; the held-out counts (`evaluation`); the Operator "
        "across every team (rounds held, won with and without it); and the outline label "
        "codes. Measured once; the client words them.",
        responses=NO_DATA,
    )
    def reference(answers: Answers) -> Response:
        found = answers.get(Feature.reference)
        if found is None:  # an export always writes it: this app database is broken
            raise NotFound(ErrorCode.not_found, path="/api/reference")
        return reply(ReferenceOut.model_validate(found))

    return api


def scoped() -> APIRouter:
    api = APIRouter(prefix="/api/teams/{team}", tags=["data"])

    @api.get(
        "/filters",
        response_model=Filters,
        summary="List the filter values a team has",
        description="Build the filter menus: every agent and player value the team has (on "
        "the map, when given), each with the number of maps behind it, and the valid `window` "
        "values with the team's maps in each; only values and windows with 2+ maps, and a map "
        "without published data gives empty lists.\n\n"
        "Show the maps next to each value so a coach does not pick a window of 1 map.\n\n"
        "`window` (default: the meta window, else the latest season, as every team route) only "
        "picks the window `opponents` and `opponent_maps` are listed for; with `map`, the "
        "opponents the team met on that map, with their maps there.",
        responses=problem(
            404,
            "unknown team or map",
            ErrorCode.team_not_found,
            ErrorCode.map_not_found,
            ErrorCode.window_not_found,
        ),
    )
    def filter_values(
        request: Request,
        team: Team,
        policy: Policy,
        map_name: MapQuery = None,
        window: WindowKey = None,
    ) -> Response:
        check_map(request, map_name)
        catalog = policy.catalog
        found = catalog.filter_values(team, map_name or None)
        # the window the opponents are listed for: the one asked, else the default one
        try:
            chosen = policy.filters(team, window, None, meta=True).window
        except NotFound:
            if window:
                raise
            chosen = ""
        listed = catalog.opponent_maps(team, chosen, map_name or None) if chosen else []
        # only the opponents the request check accepts in this window
        listed = [o for o in listed if catalog.shares_window(team, o.team, chosen)]
        met = catalog.teams_with_maps(team, chosen) if chosen else []
        update = {
            "opponents": [o.team for o in listed],
            "opponent_maps": listed,
            "teams_with_maps": met,
        }
        return reply(found.model_copy(update=update))

    return api
