from typing import TYPE_CHECKING

from fastapi import APIRouter, Response

from val_scout.api.deps import (
    Answers,
    CatalogDep,
    MapFilters,
    MatchupFilters,
    OpponentMapFilters,
    OpponentPlaceFilters,
    SheetFilters,
    VetoPairFilters,
    WeaponQuery,
    WindowFilters,
    problem,
    reply,
)
from val_scout.api.policy import Filters, Matchup
from val_scout.core.errors import NotFound
from val_scout.schemas.common import Scoped, ScopeOut
from val_scout.schemas.counters import SuggestionsOut
from val_scout.schemas.enums import ErrorCode, Feature, Weapon, weapon_feature
from val_scout.schemas.habits import HabitsOut
from val_scout.schemas.maps import MapLayer, UtilityLayer
from val_scout.schemas.matchup import MatchupOut
from val_scout.schemas.operator import OperatorOut
from val_scout.schemas.operator_timing import OperatorTimingOut
from val_scout.schemas.overview import OverviewOut
from val_scout.schemas.players import PlayersOut
from val_scout.schemas.sheet import SheetOut
from val_scout.schemas.spots import SpotsOut
from val_scout.schemas.veto import VetoOut, VetoPlanOut
from val_scout.services import counters as counters_service
from val_scout.services import maps as maps_service
from val_scout.services import matchup as matchup_service
from val_scout.services import operator as operator_service
from val_scout.services import sheet as sheet_service
from val_scout.services import veto_plan as veto_plan_service

if TYPE_CHECKING:
    from collections.abc import Callable, Iterable

    from val_scout.api.policy import VetoPair
    from val_scout.dao.answers import AnswerDao
    from val_scout.dao.catalog import Catalog

NOT_FOUND = problem(
    404,
    "unknown team or window; nothing stored for it (`no_games_in_window`: no unit of 2+ maps) or "
    "too few games to publish (`below_privacy_floor`: one vetoed series; params team, window, "
    "feature); both also name the `map`, `opponent` and `weapon` (not the Operator) asked",
    ErrorCode.team_not_found,
    ErrorCode.window_not_found,
    ErrorCode.no_games_in_window,
    ErrorCode.below_privacy_floor,
)
ERRORS = NOT_FOUND | problem(422, "invalid input", ErrorCode.invalid_request)
MAP_NOT_FOUND = problem(
    404,
    "unknown team, window or map; nothing stored for it (params team, window and the `map`, "
    "`opponent` and `weapon` asked: the cut that emptied it)",
    ErrorCode.team_not_found,
    ErrorCode.window_not_found,
    ErrorCode.no_games_in_window,
    ErrorCode.map_not_found,
)
MAP_ERRORS = MAP_NOT_FOUND | problem(422, "invalid input", ErrorCode.invalid_request)
PLACE_ERRORS = MAP_NOT_FOUND | problem(
    422, "invalid input; no map", ErrorCode.invalid_request, ErrorCode.map_required
)
OPPONENT_MAP_ERRORS = MAP_NOT_FOUND | problem(
    422,
    "invalid input; the opponent is the team, has no game in the window, or the window is Last N",
    ErrorCode.invalid_request,
    ErrorCode.invalid_opponent,
)
OPPONENT_PLACE_ERRORS = MAP_NOT_FOUND | problem(
    422,
    "invalid input; no map; opponent is the team, has no game in window, or window is Last N",
    ErrorCode.invalid_request,
    ErrorCode.map_required,
    ErrorCode.invalid_opponent,
)


PAIR_ERRORS = NOT_FOUND | problem(
    422,
    "invalid input; no opponent; opponent is the team, has no game in window, or window is Last N",
    ErrorCode.invalid_request,
    ErrorCode.invalid_opponent,
)


SHEET_ERRORS = NOT_FOUND | problem(
    422,
    "invalid input; opponent is the team, has no game in the window, or the window is Last N",
    ErrorCode.invalid_request,
    ErrorCode.invalid_opponent,
)


# the map and opponent a team answer is cut to; a pair's opponent is no cut of the team's maps
def cut(f: Filters | Matchup) -> tuple[str | None, str | None]:
    return (f.map, f.opponent) if isinstance(f, Filters) else (None, None)


def stored(
    answers: AnswerDao, feature: Feature, f: Filters | Matchup, weapon: Weapon = Weapon.operator
) -> object:
    map_name, opponent = cut(f)
    found = answers.get(feature, team=f.team, window=f.window, map=map_name, opponent=opponent)
    if found is None:
        # the 404 names the cut that emptied it, so the client can offer to remove it
        named = {"map": map_name, "opponent": opponent}
        named |= {"weapon": weapon} if weapon != Weapon.operator else {}
        named = {k: v for k, v in named.items() if v}
        if answers.below_floor(
            feature, team=f.team, window=f.window, map=map_name, opponent=opponent
        ):
            raise NotFound(
                ErrorCode.below_privacy_floor,
                team=f.team,
                window=f.window,
                feature=feature,
                **named,
            )
        raise NotFound(ErrorCode.no_games_in_window, team=f.team, window=f.window, **named)
    return found


def scope(catalog: Catalog, f: Filters | Matchup) -> ScopeOut:
    m, opponent = cut(f)
    return ScopeOut(
        window=f.window,
        maps=catalog.maps_in(f.team, f.window, m, opponent),
        map=m,
        opponent=opponent,
    )


# a stored answer (or one composed from them) with what it counted
def scoped(model: type[Scoped], body: object, catalog: Catalog, f: Filters | Matchup) -> Response:
    found = body if isinstance(body, Scoped) else model.model_validate(body)
    return reply(found.model_copy(update={"scope": scope(catalog, f)}))


# the stored answers of a page, read at once; one may be missing (no veto under 2 vetoed series)
def reader(
    answers: AnswerDao, features: Iterable[Feature], f: Filters | Matchup
) -> Callable[[Feature, str | None], object]:
    wanted = frozenset(features)
    found = answers.of_team(wanted, f.team, f.window)

    def read(feature: Feature, map_name: str | None) -> object:
        if feature not in wanted:  # it would read as missing: add it to the page's READS
            msg = f"{feature} is not read for this page"
            raise ValueError(msg)
        return found.get(feature, team=f.team, window=f.window, map=map_name)

    return read


# the weapon's answer with every weapon's held rounds under the same key
def _operator(answers: AnswerDao, f: Filters, weapon: Weapon) -> OperatorOut:
    found = stored(answers, weapon_feature(Feature.operator, weapon), f, weapon)

    def read(other: Feature) -> object:
        return answers.get(other, team=f.team, window=f.window, map=f.map, opponent=f.opponent)

    held = operator_service.weapons_held(read)
    return OperatorOut.model_validate(found).model_copy(update={"weapons": held})


def _matchup(answers: AnswerDao, f: Matchup) -> MatchupOut:
    def get(feature: Feature, team: str, opponent: str | None) -> object:
        return answers.get(feature, team=team, window=f.window, opponent=opponent)

    found = matchup_service.from_answers(get, f.team, f.opponent)
    if found is None:
        raise NotFound(ErrorCode.no_games_in_window, team=f.team, window=f.window)
    return found


# no stored veto for a team is `no_data` in the plan, not a 404
def _veto_plan(answers: AnswerDao, f: VetoPair) -> VetoPlanOut:
    def read(team: str, window: str) -> VetoOut | None:
        found = answers.get(Feature.veto, team=team, window=window, map=None)
        return VetoOut.model_validate(found) if found else None

    return veto_plan_service.compose(
        read(f.team, f.team_window),
        read(f.opponent, f.opponent_window),
        team_window=f.team_window,
        opponent_window=f.opponent_window,
    )


# without an opponent the sheet leaves out the counters, the one part aimed at it
def _sheet(answers: AnswerDao, f: Filters | Matchup) -> SheetOut:
    counters = _matchup(answers, f).counters if isinstance(f, Matchup) else []
    overview = OverviewOut.model_validate(stored(answers, Feature.overview, f))
    read = reader(answers, sheet_service.READS, f)
    return sheet_service.from_answers(read, overview, counters)


def router() -> APIRouter:
    api = APIRouter(prefix="/api/teams/{team}", tags=["team"])

    @api.get(
        "/players",
        response_model=PlayersOut,
        summary="Show a team's players and agent pools",
        description="Decision: which players' comfort agents to expect on each map.\n\n"
        "Up to 7 players, most maps first, each with their maps for the team and the agents they "
        "played (x/n of their maps). A player counts only on a map of an event where they played "
        "2+ maps. With a map: the players and their agent pool on that map alone.",
        responses=MAP_ERRORS,
    )
    def players(f: MapFilters, answers: Answers, catalog: CatalogDep) -> Response:
        return scoped(PlayersOut, stored(answers, Feature.players, f), catalog, f)

    @api.get(
        "/veto",
        response_model=VetoOut,
        summary="Show a team's map bans and picks",
        description="Decision: which three or four maps to prepare.\n\n"
        "Per map how often the team banned, picked and first-banned it (x/n series), 'once X is "
        "out, they pick Y' rules (history only), never one series' veto. Read from the recorded "
        "veto steps. Within one event a team's top ban repeats; across events it "
        "does not: an event window is the habit, a wider one history. Under 2 vetoed series in "
        "the window: 404 (`below_privacy_floor` for one, `no_games_in_window` for none).",
        responses=ERRORS,
    )
    def veto(f: WindowFilters, answers: Answers, catalog: CatalogDep) -> Response:
        return scoped(VetoOut, stored(answers, Feature.veto, f), catalog, f)

    @api.get(
        "/veto/plan",
        response_model=VetoPlanOut,
        summary="Suggest a veto order against one opponent",
        description="Decision: whom to ban and pick first, which map is left as the decider.\n\n"
        "Composed from the two teams' stored veto answers (history, x/n series), with "
        "`window` unset each read in its own meta window, else its latest season; with it, both "
        "in it (`team_window`, `opponent_window` say which): the team's first "
        "ban, the opponent's, the team's pick, the opponent's pick, the likely decider. Only a "
        "first ban in the meta window was tested to repeat (`habit`); the rest is `history`. A "
        "team with under 2 repeats gets `too_few`, one without a stored veto `no_data`; no step "
        "for it. Opponent required; the team banning first is `team`.",
        responses=PAIR_ERRORS,
    )
    def veto_plan(f: VetoPairFilters, answers: Answers) -> Response:
        return reply(_veto_plan(answers, f))

    @api.get(
        "/habits",
        response_model=HabitsOut,
        summary="Show a team's habits against the league, marked repeats or history",
        description="Decision: which tendencies to plan around and which are one-offs.\n\n"
        "Per side: pace, trades and Operator rounds; on attack: rounds won after planting and "
        "spacing at the plant; pistol rounds won (history only); with a map, the top comp. Each "
        "with the team's x/n, every other team's x/n in the same window and map, and whether it "
        "repeats in later games. What each counts: /api/reference.",
        responses=MAP_ERRORS,
    )
    def habits(f: MapFilters, answers: Answers, catalog: CatalogDep) -> Response:
        return scoped(HabitsOut, stored(answers, Feature.habits, f), catalog, f)

    @api.get(
        "/overview",
        response_model=OverviewOut,
        summary="Show a team's record and map pool",
        description="Decision: how strong the team is and on which maps.\n\n"
        "The series record (null under 2 series), maps and rounds won per map, and the maps and "
        "rounds analysed: the sample behind every other answer in the window.",
        responses=ERRORS,
    )
    def overview(f: WindowFilters, answers: Answers, catalog: CatalogDep) -> Response:
        return scoped(OverviewOut, stored(answers, Feature.overview, f), catalog, f)

    @api.get(
        "/operator",
        response_model=OperatorOut,
        summary="Show how often a team holds the Operator, on which buys and who holds it",
        description="Decision: whether to plan for their Operator, on which buys and maps.\n\n"
        "A round counts when a player holds the Operator at the end of the buy phase (the "
        "loadout). Per side and per buy (x/n rounds), per map, rounds won with and without it, "
        "the main holder, maps where it changed hands, and the first duels its holders take "
        "against every other team's in the window. With a map: all of it on that map alone. "
        "`weapon` picks the Operator (default), Outlaw, Marshal, Odin or Judge, counted the same "
        "way from the loadout; Marshal, Odin and Judge are held in few rounds, so many of their "
        "numbers "
        "are hidden. The league figures and `/sheet`, `/matchup`, `/habits` stay on the Operator. "
        "`opponent` counts only the maps against that team (see the parameter).",
        responses=OPPONENT_MAP_ERRORS,
    )
    def operator(
        f: OpponentMapFilters,
        answers: Answers,
        catalog: CatalogDep,
        weapon: WeaponQuery = Weapon.operator,
    ) -> Response:
        return scoped(OperatorOut, _operator(answers, f, weapon), catalog, f)

    @api.get(
        "/operator/timing",
        response_model=OperatorTimingOut,
        summary="Show where a team's Operator stands on a map, by time",
        description="Decision: when to expect their Operator forward on defense.\n\n"
        "Per time window of the round, whether defense holders stand forward (past the nearest "
        "plant site toward the attackers) or held back, as x/n rounds; and the cells holders "
        "stand in during the first 100 s (8+ positions per cell). History only: setups repeat "
        "weakly. Map required. `weapon` as in /operator: the heat layer is filled for the "
        "Operator, the Outlaw and the Judge only (Marshal and Odin have too few positions per "
        "cell, the "
        "layer is empty); for the Odin read the stances as set-up spots, not as an advance. "
        "`opponent` as in /operator.",
        responses=OPPONENT_PLACE_ERRORS,
    )
    def operator_timing(
        f: OpponentPlaceFilters,
        answers: Answers,
        catalog: CatalogDep,
        weapon: WeaponQuery = Weapon.operator,
    ) -> Response:
        feature = weapon_feature(Feature.operator_timing, weapon)
        found = stored(answers, feature, f, weapon)
        return scoped(OperatorTimingOut, found, catalog, f)

    @api.get(
        "/maps/utility",
        response_model=UtilityLayer,
        summary="Show where a team casts its utility on a map",
        description="Decision: which areas their utility covers.\n\n"
        'Cast positions (the caster\'s, not where the utility landed) as cells: columns "cell", '
        '"side" and "ability" (indexes into names), "count"; cells with 8+ casts only, so '
        "`abilities` says per ability how many casts there are and how many the cells draw. Map "
        "required. `opponent` as in /operator.",
        responses=OPPONENT_PLACE_ERRORS,
    )
    def maps_utility(f: OpponentPlaceFilters, answers: Answers, catalog: CatalogDep) -> Response:
        layer = MapLayer.model_validate(stored(answers, Feature.maps_utility, f))
        found = answers.get(
            Feature.spots, team=f.team, window=f.window, map=f.map, opponent=f.opponent
        )
        spots = SpotsOut.model_validate(found) if found else None
        abilities = maps_service.ability_casts(layer, spots)
        body = UtilityLayer(**dict(layer), abilities=abilities)
        return scoped(UtilityLayer, body, catalog, f)

    @api.get(
        "/spots",
        response_model=SpotsOut,
        summary="Show the places a team casts the same ability again and again",
        description="Decision: what to clear and when.\n\n"
        "A spot is a place where the team cast one ability within 3.5 m in 3+ rounds, on one "
        "side; its share is rounds with that cast of the team's rounds on the agent, beside "
        "every other team's share in the same window, map and side. `habit` theirs marks a "
        "setup our repeat test backs. Per side the 8 most used of each utility class, used in "
        "2+ maps; with the team's ability table. Map required. `opponent` as in /operator: the "
        "team's casts against it, its share still set against every other team in the window.",
        responses=OPPONENT_PLACE_ERRORS,
    )
    def spots(f: OpponentPlaceFilters, answers: Answers, catalog: CatalogDep) -> Response:
        found = stored(answers, Feature.spots, f)
        return scoped(SpotsOut, found, catalog, f)

    _counter_routes(api)
    _pair_routes(api)
    return api


def _counter_routes(api: APIRouter) -> None:
    @api.get(
        "/counters",
        response_model=SuggestionsOut,
        summary="Suggest counters from the team's strongest habits",
        description="Decision: what to prepare against them.\n\n"
        "Plain suggestions composed from the stored answers of the window (the meta window when "
        "unset): the Operator held in 40%+ of a side's rounds, one agent holding it in 50%+ of "
        "those, a spot (one ability from one place) in 60%+ of the rounds on its agent, a map "
        "banned first in 50%+ of 4+ series, eco rounds won 30%+. Each carries its x/n evidence "
        "and the share it had to reach (`threshold`); a habit under the floor or the share is "
        "left out, so the list can be empty.",
        responses=ERRORS,
    )
    def counters(f: WindowFilters, answers: Answers, catalog: CatalogDep) -> Response:
        read = reader(answers, counters_service.READS, f)
        found = counters_service.from_answers(read, catalog.maps(), f.window)
        if found is None:
            raise NotFound(ErrorCode.no_games_in_window, team=f.team, window=f.window)
        return scoped(SuggestionsOut, found, catalog, f)


def _pair_routes(api: APIRouter) -> None:
    @api.get(
        "/matchup",
        response_model=MatchupOut,
        summary="Compare a team with its next opponent before the series",
        description="Decision: where the two teams differ and which of their defense spots our "
        "attack already plays into.\n\n"
        "Both teams' map records and Operator in the window, their habits side by side (all "
        "maps), and per map the team's 3 most used defense spots with 8+ rounds behind them, "
        "each with the abilities `opponent` cast within 8 m of it on attack. Opponent "
        "required; it must have the window too.",
        responses=PAIR_ERRORS,
    )
    def matchup(f: MatchupFilters, answers: Answers, catalog: CatalogDep) -> Response:
        return scoped(MatchupOut, _matchup(answers, f), catalog, f)

    @api.get(
        "/sheet",
        response_model=SheetOut,
        summary="Print the one-page sheet on a team",
        description="Decision: what to keep on the desk for each map of the series.\n\n"
        "Per map of the predicted pool (the team's maps in the window, most played first, "
        "without one it bans in most vetoed series): its veto shares, pistol and post-plant "
        "rounds won, top comp, the Operator on the map, the 3 busiest setups (most casts before "
        "20 s) and the 3 counters of /matchup. The stored overview, veto, Operator, habits, "
        "spots and matchup answers on one page, nothing counted anew. Without `opponent` the "
        "counters are left out (empty lists), the rest is the same.",
        responses=SHEET_ERRORS,
    )
    def sheet(f: SheetFilters, answers: Answers, catalog: CatalogDep) -> Response:
        return scoped(SheetOut, _sheet(answers, f), catalog, f)
