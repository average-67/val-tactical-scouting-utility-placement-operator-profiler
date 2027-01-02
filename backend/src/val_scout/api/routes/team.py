from fastapi import APIRouter

from val_scout.api.deps import (
    Applicable,
    Data,
    HabitsCut,
    HolderCut,
    MapFilters,
    OpponentMapFilters,
    OpponentPlaceFilters,
    SideCut,
    SpotsCut,
    UtilityCut,
    WindowFilters,
)
from val_scout.api.params import GunQuery, WeaponQuery
from val_scout.api.responses import ERRORS, problem
from val_scout.schemas.enums import ErrorCode, Weapon
from val_scout.schemas.map.maps import FightsLayer, PositionsOut, UtilityLayer
from val_scout.schemas.map.spots import SpotsOut
from val_scout.schemas.operator.holds import OperatorOut
from val_scout.schemas.operator.timing import OperatorTimingOut
from val_scout.schemas.players import PlayersOut
from val_scout.schemas.rounds.habits import HabitsOut
from val_scout.schemas.rounds.overview import OverviewOut
from val_scout.schemas.rounds.spike import SpikeOut
from val_scout.schemas.veto import VetoOut
from val_scout.schemas.window import Windowed
from val_scout.services.live.answers import (
    FIGHTS,
    HABITS,
    HOLDS,
    OVERVIEW,
    PLAYERS,
    POSITIONS,
    SPIKE,
    SPOTS,
    TIMING,
    UTILITY,
    VETO,
    Topic,
)
from val_scout.services.live.dataset import Dataset
from val_scout.services.matches.slices import Slice
from val_scout.services.matchup import cuts
from val_scout.services.operator import holds as operator_service

MAP_NOT_FOUND = problem(
    404,
    "unknown team, window or map; no game for it, or none with round detail "
    "(params team, window and the `map`, `opponent` and `weapon` asked: the cut that emptied it)",
    ErrorCode.team_not_found,
    ErrorCode.window_not_found,
    ErrorCode.no_games_in_window,
    ErrorCode.no_round_detail,
    ErrorCode.map_not_found,
)
MAP_ERRORS = MAP_NOT_FOUND | problem(422, "invalid input", ErrorCode.invalid_request)
OPPONENT_MAP_ERRORS = MAP_NOT_FOUND | problem(
    422,
    "invalid input; the opponent is the team (`same_team`), has no game in the window",
    ErrorCode.invalid_request,
    ErrorCode.invalid_opponent,
    ErrorCode.same_team,
)
OPPONENT_PLACE_ERRORS = MAP_NOT_FOUND | problem(
    422,
    "invalid input; no map; the opponent is the team (`same_team`), has no game in window",
    ErrorCode.invalid_request,
    ErrorCode.map_required,
    ErrorCode.invalid_opponent,
    ErrorCode.same_team,
)


def served[T: Windowed](data: Dataset, topic: Topic[T], s: Slice, **asked: str) -> T:
    found = data.answers.read(topic, s, **asked)
    return found.model_copy(
        update={
            "window": data.catalog.window(s.team, s.window),
            "games": topic.games(data.answers.store, s),
        }
    )


def _of_weapon[T: Windowed](
    data: Dataset, topics: dict[Weapon, Topic[T]], s: Slice, weapon: Weapon
) -> T:
    asked = {} if weapon == Weapon.operator else {"weapon": weapon.value}
    return served(data, topics[weapon], s, **asked)


def router() -> APIRouter:
    api = APIRouter(prefix="/api/teams/{team}", tags=["team"], dependencies=[Applicable])

    @api.get(
        "/players",
        summary="Show a team's players and agent pools",
        description="Decision: which agents each player played on each map.\n\n"
        "The five players with the latest maps of the window, most maps first, each with their "
        "maps for the team and the agents they "
        "played (count/total of their maps). With a map: the players and their agent pool on "
        "that map "
        "alone. "
        "`operator_survival`: the rounds he was not killed in while holding the Operator, "
        "beside the players of the games the team did not play (null with a map or without "
        "Operator rounds). "
        "`utility`: how much utility of each kind the team and each player used, and how many "
        "charges were left when the rounds ended.",
        responses=MAP_ERRORS,
    )
    def players(f: MapFilters, data: Data) -> PlayersOut:
        return served(data, PLAYERS, f)

    @api.get(
        "/veto",
        summary="Show a team's map bans and picks",
        description="Decision: which three or four maps to prepare.\n\n"
        "Per map how often the team banned, picked and first-banned it (count/total series), "
        "'once X is "
        "out, they pick Y' rules, never one series' veto. Read from the "
        "recorded veto steps. Within one event a team's top ban repeats; across events it "
        "does not: an event window is the habit, a wider one history. With no vetoed series in "
        "the window: 404 (`not_recorded` when the data records no "
        "veto for the team in the window, `no_games_in_window` when it has no games).",
        responses=ERRORS,
    )
    def veto(f: WindowFilters, data: Data) -> VetoOut:
        return served(data, VETO, f)

    @api.get(
        "/habits",
        summary="Show a team's habits against the league",
        description="Decision: which tendencies to plan around and which are one-offs.\n\n"
        "Per side: pace and trades; on attack: rounds won after planting and spacing at the "
        "plant; pistol rounds won; light buys after a lost pistol (a record, no league figure); "
        "with a map, the top comp. Each with the team's count/total and that of "
        "the games the team did not play in the same window and map; whether it came back in "
        "later games: "
        "/api/accuracy. `money` is a record: the team's gear and credits by round of a half beside "
        "the league's. `side` "
        "keeps the habits and the money counted on that side; the habits of both sides (pistol, "
        "comp) go.",
        responses=MAP_ERRORS,
    )
    def habits(f: MapFilters, data: Data, cut: HabitsCut) -> HabitsOut:
        return cuts.habits(served(data, HABITS, f), cut)

    @api.get(
        "/overview",
        summary="Show a team's record and map pool",
        description="Decision: how strong the team is and on which maps.\n\n"
        "The series record (null without a series), maps and rounds won per map, and rounds "
        "analysed: the sample behind every other answer in the window; `sides` the round "
        "win rate per side and `economy` per buy (count/total rounds); `pistol` the pistol rounds, "
        "the round after a won pistol and the one after that.",
        responses=ERRORS,
    )
    def overview(f: WindowFilters, data: Data) -> OverviewOut:
        return served(data, OVERVIEW, f)

    @api.get(
        "/operator",
        summary="Show how often a team holds the Operator, on which buys and who holds it",
        description="Decision: whether to plan for their Operator, on which buys and maps.\n\n"
        "A round counts when a player holds the Operator at the end of the buy phase (the "
        "loadout). Per side and per buy (count/total rounds), per map, rounds won with and "
        "without it, "
        "the main holder, maps where it changed hands, and the first duels its holders take "
        "against those of the games the team did not play. "
        "Every `league_*` figure is the same count over the window's games (on the map) the team "
        "did not play "
        "(and `weapons[].league` per weapon). With a map: all of it on that map alone. "
        "`weapon` picks the Operator (default), Outlaw, Marshal, Odin or Judge, counted the same "
        "way from the loadout; Marshal, Odin and Judge are held in few rounds, so many of their "
        "numbers "
        "are small. `/sheet` and `/matchup` stay on the Operator. "
        "`opponent` counts only the maps against that team (see the parameter). `agent` or "
        "`player` (not both) cuts the whole page to one holder: `hold`, `won_with`, "
        "`won_without` and `opening_duels` become theirs (their rounds over the team's), "
        "`main_holder` is the player, `by_agent` or `by_player` is their row alone (its `maps` "
        "is the maps they held the weapon on), and what is not counted per "
        "holder (`changes_hands` null; `by_buy`, `by_map`, `weapons` empty) "
        "is left out. Operator, Outlaw and Judge only: the Marshal and Odin answer 422 "
        "`invalid_request` (`reason` not_stored); a holder not listed in `by_agent` or "
        "`by_player` answers 404 `no_games_in_window`.",
        responses=OPPONENT_MAP_ERRORS,
    )
    def operator(
        f: OpponentMapFilters,
        data: Data,
        cut: HolderCut,
        weapon: WeaponQuery = Weapon.operator,
    ) -> OperatorOut:
        found = _of_weapon(data, HOLDS, f, weapon)
        held = operator_service.weapons_held(lambda w: data.answers.find(HOLDS[w], f))
        return cuts.operator(found.model_copy(update={"weapons": held}), cut, weapon)

    _places(api)
    _fights(api)
    _spike(api)

    return api


def _places(api: APIRouter) -> None:
    @api.get(
        "/maps/operator",
        summary="Show where a team's Operator stands on a map, by time",
        description="Decision: when their Operator stood forward on defense.\n\n"
        "Per time window of the round, whether defense holders stand forward (past the nearest "
        "plant site toward the attackers) or held back, as count/total rounds; and the cells "
        "holders "
        "stand in during the first 100 s (every cell with a count). Each window also lists the "
        "five cells holders stood in most often, named by the nearest callout, as count/total "
        "defense rounds, and the defense rounds with no holder in it. A history of what the team "
        "did, not a forecast. Map required. `weapon` as in /operator: the heat layer is filled for "
        "the Operator, the Outlaw and the Judge only (Marshal and Odin have too few positions per "
        "cell, the "
        "layer is empty); for the Odin read the stances as set-up spots, not as an advance. "
        "`opponent` as in /operator. `side` keeps the layer's rows on that side, and the stances "
        "(defense rows) only for `defender`.",
        responses=OPPONENT_PLACE_ERRORS,
    )
    def maps_operator(
        f: OpponentPlaceFilters,
        data: Data,
        cut: SideCut,
        weapon: WeaponQuery = Weapon.operator,
    ) -> OperatorTimingOut:
        return cuts.timing(_of_weapon(data, TIMING, f, weapon), cut)

    @api.get(
        "/maps/utility",
        summary="Show where a team casts its utility on a map",
        description="Decision: which areas their utility covers.\n\n"
        'Cast positions (the caster\'s, not where the utility landed) as cells: columns "cell", '
        '"side" and "ability" (indexes into names), "count"; every cell with a count is listed; '
        "/spots `abilities[].drawn` says per ability how many casts the cells draw. Map required. "
        "`opponent` as in /operator. `side`, `ability` and `agent` keep the cell rows (an "
        "agent through its abilities in /spots; `role` the agents of a role; `kind` the abilities "
        "of a utility kind); each cell row names its nearest callout.",
        responses=OPPONENT_PLACE_ERRORS,
    )
    def maps_utility(f: OpponentPlaceFilters, data: Data, cut: UtilityCut) -> UtilityLayer:
        found = served(data, UTILITY, f)
        if cut.agent is None and cut.role is None:
            return cuts.layer(found, cut, None)
        table = data.answers.read(SPOTS, f).abilities
        return cuts.layer(found, cut, {a.ability: a.agent for a in table})

    @api.get(
        "/spots",
        summary="Show the places a team casts the same ability most often",
        description="Decision: what to clear and when.\n\n"
        "A spot is a place where the team cast one ability within 3.5 m in 3+ rounds, on one "
        "side; its share is rounds with that cast of the team's rounds on the agent, beside "
        "that of the games the team did not play in the same window, map and side. Per side the 8 "
        "most used "
        "of each utility class, used in 2+ maps; with the team's ability table (`uses`, and "
        "`drawn`: the casts /maps/utility draws). Map required. "
        "`opponent` as in /operator: the team's casts against it, its share set against the "
        "window's games the team did not play. `side`, `agent`, `ability` and `player` keep the "
        "rows "
        "that match (`player`: a handle of a spot, its owner, or the top player of an ability); "
        "the ability table is not counted per side, so `side` empties it. The cut is echoed in "
        "`scope`.",
        responses=OPPONENT_PLACE_ERRORS,
    )
    def spots(f: OpponentPlaceFilters, data: Data, cut: SpotsCut) -> SpotsOut:
        return cuts.spots(served(data, SPOTS, f), cut)


def _fights(api: APIRouter) -> None:
    @api.get(
        "/maps/fights",
        summary="Show where a team's players kill from and die on a map",
        description="Decision: which places they win and lose fights in.\n\n"
        "Per side, the cells the team's players killed from and the cells they died in, up to 12 "
        "each, as count/total of the team's kills (or deaths) on the map and side, each named by "
        "its nearest callout. Map required. `opponent` as in /operator. A record of what "
        "happened, not a forecast.",
        responses=OPPONENT_PLACE_ERRORS,
    )
    def maps_fights(f: OpponentPlaceFilters, data: Data) -> FightsLayer:
        return served(data, FIGHTS, f)

    @api.get(
        "/maps/positions",
        summary="Show where a team's players stand on a map with a gun",
        description="Decision: where to expect each gun, and when.\n\n"
        "The seconds the team's players stood in each part of the map in the first 100 s of a "
        "round, per side, part of the round (0-20, 20-40, 40-60, 60-100 s), player and agent. "
        "`weapon` keeps the rounds the player held that gun at the end of the buy phase. Map "
        "required. `opponent` as in /operator. `side` keeps that side. A record, not a forecast.",
        responses=OPPONENT_PLACE_ERRORS,
    )
    def maps_positions(
        f: OpponentPlaceFilters, data: Data, cut: SideCut, weapon: GunQuery = None
    ) -> PositionsOut:
        found = served(data, POSITIONS[weapon], f, **({"weapon": weapon} if weapon else {}))
        return found.model_copy(update={"layer": cuts.layer(found.layer, cut, None)})


def _spike(api: APIRouter) -> None:
    @api.get(
        "/spike",
        summary="Show where, when and how often the spike goes down in a team's rounds",
        description="Decision: which site to expect, how long to wait for it, who plants, and "
        "whether to give a site up or retake it.\n\n"
        "Per map and side: the rounds with a plant (the team's own on attack, the opponents' on "
        "defence), the rounds the team won after it, both beside the window's games the team did "
        "not "
        "play; the same per bomb site, with the cells planted in; the part of the round; and on "
        "attack the players who planted. Rounds with round detail only. A record, not a "
        "forecast.",
        responses=ERRORS,
    )
    def spike(f: WindowFilters, data: Data) -> SpikeOut:
        return served(data, SPIKE, f)
