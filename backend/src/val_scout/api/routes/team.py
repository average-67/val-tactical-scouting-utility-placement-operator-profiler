from fastapi import APIRouter, Response

from val_scout.api.deps import (
    Answers,
    CatalogDep,
    HolderCut,
    MapFilters,
    OpponentMapFilters,
    OpponentPlaceFilters,
    PlaceFilters,
    SideCut,
    SpotsCut,
    UtilityCut,
    WindowFilters,
)
from val_scout.api.params import WeaponQuery
from val_scout.api.policy import Filters
from val_scout.api.responses import ERRORS, problem, scoped
from val_scout.schemas.enums import ErrorCode, Feature, Weapon, weapon_feature
from val_scout.schemas.habits import HabitsOut
from val_scout.schemas.maps import UtilityLayer
from val_scout.schemas.operator import OperatorOut
from val_scout.schemas.operator_timing import OperatorTimingOut
from val_scout.schemas.overview import OverviewOut
from val_scout.schemas.players import PlayersOut
from val_scout.schemas.site_read import SiteReadOut
from val_scout.schemas.spots import SpotsOut
from val_scout.schemas.veto import VetoOut
from val_scout.services import cuts
from val_scout.services.cuts import RowCut
from val_scout.services.operator import holds as operator_service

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


# the weapon's answer with every weapon's held rounds under the same key
def _operator(answers: Answers, f: Filters, weapon: Weapon) -> OperatorOut:
    found = answers.read(f.key(weapon_feature(Feature.operator, weapon)), weapon=weapon)
    held = operator_service.weapons_held(lambda other: answers.fetch(f.key(other)))
    return OperatorOut.model_validate(found).model_copy(update={"weapons": held})


# for an agent cut of the utility layer: the agent of each ability, from the spots of the same key
def _agents(answers: Answers, f: Filters, cut: RowCut) -> dict[str, str] | None:
    if cut.agent is None:
        return None
    table = SpotsOut.model_validate(answers.read(f.key(Feature.spots))).abilities
    return {a.ability: a.agent for a in table}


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
        return scoped(PlayersOut, answers.read(f.key(Feature.players)), catalog, f)

    @api.get(
        "/veto",
        response_model=VetoOut,
        summary="Show a team's map bans and picks",
        description="Decision: which three or four maps to prepare.\n\n"
        "Per map how often the team banned, picked and first-banned it (x/n series), 'once X is "
        "out, they pick Y' rules (`evidence` history), never one series' veto. Read from the "
        "recorded veto steps. Within one event a team's top ban repeats; across events it "
        "does not: an event window is the habit, a wider one history. Under 2 vetoed series in "
        "the window: 404 (`below_privacy_floor` for one, `not_recorded` when the data records no "
        "veto for the team in the window, `no_games_in_window` when it has no games).",
        responses=ERRORS,
    )
    def veto(f: WindowFilters, answers: Answers, catalog: CatalogDep) -> Response:
        return scoped(VetoOut, answers.read(f.key(Feature.veto)), catalog, f)

    @api.get(
        "/habits",
        response_model=HabitsOut,
        summary="Show a team's habits against the league, marked repeats or history",
        description="Decision: which tendencies to plan around and which are one-offs.\n\n"
        "Per side: pace, trades and Operator rounds; on attack: rounds won after planting and "
        "spacing at the plant; pistol rounds won; with a map, the top comp. Each "
        "with the team's x/n, every other team's x/n in the same window and map, and whether it "
        "repeats in later games (`evidence`, `test`). What each counts: /api/reference. `side` "
        "keeps the habits counted on that side; the habits of both sides (pistol, comp) go.",
        responses=MAP_ERRORS,
    )
    def habits(f: MapFilters, answers: Answers, catalog: CatalogDep, cut: SideCut) -> Response:
        found = HabitsOut.model_validate(answers.read(f.key(Feature.habits)))
        return scoped(HabitsOut, cuts.habits(found, cut), catalog, f, cut)

    @api.get(
        "/overview",
        response_model=OverviewOut,
        summary="Show a team's record and map pool",
        description="Decision: how strong the team is and on which maps.\n\n"
        "The series record (null under 2 series), maps and rounds won per map, and the maps and "
        "rounds analysed: the sample behind every other answer in the window; `sides` the round "
        "win rate per side (x/n rounds).",
        responses=ERRORS,
    )
    def overview(f: WindowFilters, answers: Answers, catalog: CatalogDep) -> Response:
        return scoped(OverviewOut, answers.read(f.key(Feature.overview)), catalog, f)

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
        "`opponent` counts only the maps against that team (see the parameter). `agent` or "
        "`player` (not both) cuts the whole page to one holder: `hold`, `by_buy`, `won_with`, "
        "`won_without` and `opening_duels` become his (his rounds over the team's), `main_holder` "
        "is the player, `by_agent` or `by_player` is his row alone, `scope.played` is the maps he "
        "held the weapon on, and what is not counted per "
        "holder (`changes_hands`, `pickups`, `pickups_precise` null; `by_map`, `weapons` empty) "
        "is left out. Operator, Outlaw and Judge only: the Marshal and Odin answer 422 "
        "`invalid_request` (`reason` not_stored); a holder not listed in `by_agent` or "
        "`by_player`, or whose rounds held the floor hides, answers 404 `no_games_in_window`.",
        responses=OPPONENT_MAP_ERRORS,
    )
    def operator(
        f: OpponentMapFilters,
        answers: Answers,
        catalog: CatalogDep,
        cut: HolderCut,
        weapon: WeaponQuery = Weapon.operator,
    ) -> Response:
        out = cuts.operator(_operator(answers, f, weapon), cut, weapon)
        return scoped(OperatorOut, out, catalog, f, cut)

    @api.get(
        "/maps/operator",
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
        "`opponent` as in /operator. `side` keeps the layer's rows on that side, and the stances "
        "(defense rows) only for `defender`.",
        responses=OPPONENT_PLACE_ERRORS,
    )
    def maps_operator(
        f: OpponentPlaceFilters,
        answers: Answers,
        catalog: CatalogDep,
        cut: SideCut,
        weapon: WeaponQuery = Weapon.operator,
    ) -> Response:
        feature = weapon_feature(Feature.operator_timing, weapon)
        found = OperatorTimingOut.model_validate(answers.read(f.key(feature), weapon=weapon))
        return scoped(OperatorTimingOut, cuts.timing(found, cut), catalog, f, cut)

    @api.get(
        "/maps/utility",
        response_model=UtilityLayer,
        summary="Show where a team casts its utility on a map",
        description="Decision: which areas their utility covers.\n\n"
        'Cast positions (the caster\'s, not where the utility landed) as cells: columns "cell", '
        '"side" and "ability" (indexes into names), "count"; cells with 8+ casts only; '
        "/spots `abilities[].drawn` says per ability how many casts the cells draw. Map required. "
        "`opponent` as in /operator. `side`, `ability` and `agent` keep the stored cell rows (an "
        "agent through its abilities in /spots).",
        responses=OPPONENT_PLACE_ERRORS,
    )
    def maps_utility(
        f: OpponentPlaceFilters, answers: Answers, catalog: CatalogDep, cut: UtilityCut
    ) -> Response:
        found = UtilityLayer.model_validate(answers.read(f.key(Feature.maps_utility)))
        return scoped(
            UtilityLayer, cuts.layer(found, cut, _agents(answers, f, cut)), catalog, f, cut
        )

    @api.get(
        "/spots",
        response_model=SpotsOut,
        summary="Show the places a team casts the same ability again and again",
        description="Decision: what to clear and when.\n\n"
        "A spot is a place where the team cast one ability within 3.5 m in 3+ rounds, on one "
        "side; its share is rounds with that cast of the team's rounds on the agent, beside "
        "every other team's share in the same window, map and side. `evidence` repeats marks a "
        "setup in 4+ maps and 80%+ of them, 10+ points above the league (`test` spots_own); "
        "history otherwise, `test` spots_standard under 40% of the maps. Per side the 8 most used "
        "of each utility class, used in 2+ maps; with the team's ability table (`uses`, and "
        "`drawn`: the casts /maps/utility draws). Map required. "
        "`opponent` as in /operator: the team's casts against it, its share set against every "
        "other team in the window. `side`, `agent`, `ability` and `player` keep the stored rows "
        "that match (`player`: a handle of a spot, its owner, or the top player of an ability); "
        "the ability table is not counted per side, so `side` empties it. The cut is echoed in "
        "`scope`.",
        responses=OPPONENT_PLACE_ERRORS,
    )
    def spots(
        f: OpponentPlaceFilters, answers: Answers, catalog: CatalogDep, cut: SpotsCut
    ) -> Response:
        found = SpotsOut.model_validate(answers.read(f.key(Feature.spots)))
        return scoped(SpotsOut, cuts.spots(found, cut), catalog, f, cut)

    @api.get(
        "/maps/site-read",
        response_model=SiteReadOut,
        summary="Show where a team's attackers stand by the time and the site it plants",
        description="Decision: which site to hold when their attackers have taken position.\n\n"
        "At 20, 40, 60 and 100 s after the buy phase, the area where 3 or more alive attackers "
        "stood (a site, the attacker spawn, or `mixed`), and the site each of those rounds was "
        "then planted on (x/n rounds, only rounds planted after that time; a round without a "
        "plant is not counted). `league` is every other team's read in the same window and map. "
        "Map required. `evidence` and `test` say whether the team's own history beat the "
        "league's. `side` `defender` empties the read (attackers only).",
        responses=PLACE_ERRORS,
    )
    def maps_site_read(
        f: PlaceFilters, answers: Answers, catalog: CatalogDep, cut: SideCut
    ) -> Response:
        found = SiteReadOut.model_validate(answers.read(f.key(Feature.site_read)))
        return scoped(SiteReadOut, cuts.site_read(found, cut), catalog, f, cut)

    return api
