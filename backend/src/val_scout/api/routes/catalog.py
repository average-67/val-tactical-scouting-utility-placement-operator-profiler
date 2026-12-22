from fastapi import APIRouter, Request, Response

from val_scout.api.deps import Answers, Applicable, CatalogDep, Policy, check_map
from val_scout.api.params import MapQuery, Team, WindowKey
from val_scout.api.policy import Filters as Scope
from val_scout.api.responses import problem, reply
from val_scout.core.errors import NotFound
from val_scout.core.order import ranked
from val_scout.core.windows import is_patch_window
from val_scout.dao.catalog import Catalog
from val_scout.schemas.accuracy import AccuracyOut
from val_scout.schemas.enums import ErrorCode, Feature
from val_scout.schemas.team import (
    FiltersOut,
    HealthOut,
    OpponentEntry,
    OpponentGames,
    PlayerPlacesOut,
    TeamEntry,
    ValueGames,
    WindowEntry,
)

NO_DATA = problem(404, "the export stored no accuracy answer", ErrorCode.not_found)


def _maps(catalog: Catalog, f: Scope) -> list[ValueGames]:
    found = {
        m: catalog.maps_in(f.team, f.window, m) for m in ([f.map] if f.map else catalog.maps())
    }
    return [ValueGames(value=m, games=n) for m, n in ranked(found) if n]


def _values(found: list[WindowEntry]) -> list[ValueGames]:
    return [ValueGames(value=w.value, games=w.played) for w in found]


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
        "record, series record (count/total series) and league, most maps first; send `slug` "
        "back as "
        "{team} in every team route.\n\n"
        "`games` counts the latest `season`, `all_games` and `series` every valid map; the league "
        "is the one of the team's latest event.",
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


# the request check refuses an opponent without the window: no detail to cut to
def _met(catalog: Catalog, team: str, window: str, o: OpponentEntry) -> OpponentGames:
    shared = catalog.shares_window(team, o.team, window)
    return OpponentGames(
        value=o.team,
        games=o.played,
        detail=o.detail if shared else 0,
        by_map=[ValueGames(value=m.map, games=m.played) for m in o.by_map if shared and m.detail],
    )


def scoped() -> APIRouter:
    api = APIRouter(prefix="/api/teams/{team}", tags=["data"], dependencies=[Applicable])

    @api.get(
        "/filters",
        response_model=FiltersOut,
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
        try:
            chosen = policy.filters(team, window, None, meta=True).window
        except NotFound:
            if window:
                raise
            chosen = ""
        listed = catalog.opponent_maps(team, chosen, map_name or None) if chosen else []
        keys = {k for w in found.windows for k in (w.value, *w.also)}
        out = FiltersOut(
            window=catalog.window(team, chosen),
            games=catalog.maps_in(team, chosen, map_name or None),
            seasons=_values(found.seasons),
            events=_values(found.events),
            patches=[ValueGames(value=p.patch, games=p.played) for p in found.patches],
            ranges=sorted(k for k in keys if is_patch_window(k)),
            maps=_maps(catalog, Scope(team, chosen, None, map_name or None)) if chosen else [],
            agents=[ValueGames(value=v.value, games=v.played) for v in found.agents],
            players=[ValueGames(value=v.value, games=v.played) for v in found.players],
            opponents=[_met(catalog, team, chosen, o) for o in listed],
        )
        return reply(out)

    return api
