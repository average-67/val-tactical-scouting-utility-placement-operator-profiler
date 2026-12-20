from fastapi import APIRouter, Request, Response

from val_scout.api.deps import Answers, CatalogDep, Policy, check_map, get_answers
from val_scout.api.params import MapQuery, Team, WindowKey
from val_scout.api.policy import Filters as Scope
from val_scout.api.responses import problem, reply
from val_scout.core.errors import NotFound
from val_scout.core.order import ranked
from val_scout.dao.catalog import Catalog
from val_scout.schemas.accuracy import AccuracyOut
from val_scout.schemas.enums import ErrorCode, Feature, Side
from val_scout.schemas.scope import ScopeOut
from val_scout.schemas.team import (
    Filters,
    HealthOut,
    PlayerPlacesOut,
    SideEntry,
    SliceEntry,
    TeamEntry,
    WeaponEntry,
)
from val_scout.services.operator import holds as operator_service
from val_scout.services.operator.holds import BLOCK_WEAPONS

NO_DATA = problem(404, "the export stored no accuracy answer", ErrorCode.not_found)


# the sides, maps and weapons the window (and the map) answers for, from the stored answers
def _slices(catalog: Catalog, answers: Answers, f: Scope) -> dict[str, list]:
    played = catalog.maps_in(f.team, f.window, f.map)
    maps = [f.map] if f.map else catalog.maps()
    found = {m: catalog.maps_in(f.team, f.window, m) for m in maps}
    held = operator_service.weapons_held(lambda w: answers.fetch(f.key(w)))
    return {
        "sides": [SideEntry(value=s, played=played) for s in Side if played],
        "slices": [SliceEntry(value=m, played=n) for m, n in ranked(found) if n],
        "weapons": [
            WeaponEntry(value=w.weapon, held=w.held, holders=w.weapon in BLOCK_WEAPONS)
            for w in held
        ],
    }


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
        "Maps and series count every valid map; the league is the one of the team's latest "
        "event.",
    )
    def teams(catalog: CatalogDep) -> Response:
        return reply(catalog.teams())

    @api.get(
        "/players",
        response_model=PlayerPlacesOut,
        summary="List the players' countries and regions",
        description="Put a flag next to a player and filter players by where they are from: each "
        "handle's country and region. Show the source with the flags.",
    )
    def player_places(catalog: CatalogDep) -> Response:
        p = catalog.profiles
        out = PlayerPlacesOut(source=p.players_source, fetched=p.players_fetched, players=p.players)
        return reply(out)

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
        "/accuracy",
        response_model=AccuracyOut,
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
    def accuracy(answers: Answers) -> Response:
        found = answers.get(Feature.accuracy)
        if found is None:  # an export always writes it: this app database is broken
            raise NotFound(ErrorCode.not_found, path="/api/accuracy")
        return reply(AccuracyOut.model_validate(found))

    return api


def scoped() -> APIRouter:
    api = APIRouter(prefix="/api/teams/{team}", tags=["data"])

    @api.get(
        "/filters",
        response_model=Filters,
        summary="List the filter values a team has",
        description="Build the filter menus: every agent and player value the team has (on "
        "the map, when given), each with the number of maps behind it, and the valid `window` "
        "values with the team's maps in each; a map without data gives empty lists.\n\n"
        "Show the maps next to each value so a coach does not pick a window of 1 map.\n\n"
        "`window` (default: the meta window, else the latest season, as every team route) picks "
        "the window `opponents`, `sides`, `slices` (the maps) and `weapons` are listed for; "
        "with `map`, the opponents the team met on that map, with their maps there. Key names "
        "match the League app's where they apply: `sides`, `slices`, `opponents`, `windows`.",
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
        counted = ScopeOut(
            window=chosen,
            played=catalog.maps_in(team, chosen, map_name or None),
            map=map_name or None,
        )
        update = {"opponents": listed, "teams_with_maps": met, "scope": counted}
        if chosen:
            update |= _slices(
                policy.catalog, get_answers(request), Scope(team, chosen, None, map_name or None)
            )
        return reply(found.model_copy(update=update))

    return api
