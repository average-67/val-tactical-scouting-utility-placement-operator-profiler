from fastapi import APIRouter

from val_scout.api.deps import (
    Applicable,
    Data,
    MatchupFilters,
    Policy,
    SheetFilters,
    VetoPairFilters,
)
from val_scout.api.params import GoneQuery
from val_scout.api.responses import NOT_FOUND, problem
from val_scout.core.errors import NotFound
from val_scout.schemas.enums import ErrorCode
from val_scout.schemas.matchup.flags import FlagCountersOut, FlagsOut
from val_scout.schemas.matchup.matchup import MatchupOut
from val_scout.schemas.matchup.sheet import SheetOut
from val_scout.schemas.veto import VetoPlanOut
from val_scout.schemas.window import Windowed
from val_scout.services.live.answers import OVERVIEW
from val_scout.services.live.dataset import Dataset
from val_scout.services.matches.slices import Slice
from val_scout.services.matchup import counters as counters_service
from val_scout.services.matchup import matchup as matchup_service
from val_scout.services.matchup import sheet as sheet_service
from val_scout.services.veto import plan as veto_plan_service

PAIR_ERRORS = NOT_FOUND | problem(
    422,
    "invalid input; no opponent; the opponent is the team (`same_team`), has no game in window",
    ErrorCode.invalid_request,
    ErrorCode.invalid_opponent,
    ErrorCode.same_team,
)


SHEET_ERRORS = NOT_FOUND | problem(
    422,
    "invalid input; the opponent is the team (`same_team`), has no game in the window",
    ErrorCode.invalid_request,
    ErrorCode.invalid_opponent,
    ErrorCode.same_team,
)


def labelled[T: Windowed](data: Dataset, found: T, s: Slice) -> T:
    window = data.catalog.window(s.team, s.window)
    return found.model_copy(
        update={"window": window, "games": OVERVIEW.games(data.answers.store, s)}
    )


def flags_of(data: Dataset, s: Slice) -> FlagsOut:
    event = data.catalog.is_event(s.team, s.window)
    return labelled(data, counters_service.build(data.answers, s, data.claims, event=event), s)


def router() -> APIRouter:
    api = APIRouter(prefix="/api/teams/{team}", tags=["team"], dependencies=[Applicable])

    @api.get(
        "/veto/plan",
        summary="Suggest a veto order against one opponent",
        description="Decision: whom to ban and pick first, which map is left as the decider.\n\n"
        "The team's first ban, the opponent's, the team's pick, the opponent's pick, the decider, "
        "each with up to three maps, most likely first. A ban or pick is the map the team banned "
        "first or picked most often over its last 10 vetoed series, the newest counting most; "
        "the decider is the maps both teams played most. The window does not change them; it "
        "sets `rate`, what the team did with the map before (count/total series): unset, each "
        "team's own meta window, else its latest "
        "season (`team_window`, `opponent_window` say which). How often the names were right is "
        "in /api/accuracy (`veto_first_ban`, `veto_pick`, `veto_decider`). "
        "`readiness` is the team's sheet lines per map that held (count of total lines, /review). "
        "Opponent required; the team banning first is `team`. `gone` (repeated) names the "
        "maps taken so far: the plan starts after them (the what-if of /veto `after`).",
        responses=PAIR_ERRORS,
    )
    def veto_plan(
        f: VetoPairFilters, data: Data, policy: Policy, gone: GoneQuery = None
    ) -> VetoPlanOut:
        taken = tuple(name for m in gone or [] if (name := policy.map(m)))
        return veto_plan_service.build(data.answers, f.team, f.opponent, taken)

    @api.get(
        "/counters",
        summary="Suggest counters from the team's strongest habits",
        description="Decision: what to prepare against them.\n\n"
        "The same flags as /flags, for the window (the meta window when unset): only calls that "
        "held up, so the list can be empty. "
        "`counters` are the spot counters of /matchup (the same rows): with `opponent`, the "
        "abilities it cast near each of the team's defense spots; without, the spots alone.",
        responses=SHEET_ERRORS,
    )
    def counters(f: SheetFilters, data: Data) -> FlagCountersOut:
        scope, opponent = f
        found = flags_of(data, scope)
        return FlagCountersOut(
            flags=found.flags,
            window=found.window,
            games=found.games,
            counters=matchup_service.counters(
                data.answers.store, scope.window, scope.team, opponent
            ),
        )

    @api.get(
        "/matchup",
        summary="Compare a team with its next opponent before the series",
        description="Decision: where the two teams differ and which of their defense spots our "
        "attack already plays into.\n\n"
        "Both teams' map records and Operator in the window, their habits side by side (all "
        "maps), `win` (the chance of `team` winning one map against `opponent`, over every "
        "window, `kind` naming its accuracy row; the only percent), and per map the team's 3 "
        "most used defense spots with 8+ rounds behind them, "
        "each with the abilities `opponent` cast within 8 m of it on attack. With `map`, also "
        "`difference`: per cell where either team casts utility, both teams' rounds with a cast "
        "there, side by side. Opponent required; it must have the window too.",
        responses=PAIR_ERRORS,
    )
    def matchup(f: MatchupFilters, data: Data) -> MatchupOut:
        found = matchup_service.build(data.answers, *f)
        if found is None:
            raise NotFound(ErrorCode.no_games_in_window, team=f.team.team, window=f.team.window)
        return labelled(data, found, f.team.on(None))

    @api.get(
        "/sheet",
        summary="Print the one-page sheet on a team",
        description="Decision: what to keep on the desk for each map of the series.\n\n"
        "Per map of the active pool (`pool` of /veto) the team played in the window, most played "
        "first: its veto shares, pistol and post-plant "
        "rounds won, top comp, the Operator on the map, the 3 busiest setups (most casts before "
        "20 s) and the 3 counters of /matchup. The same numbers as on the other pages. "
        "Without `opponent` the counters are left out (empty lists), the rest is the same.",
        responses=SHEET_ERRORS,
    )
    def sheet(f: SheetFilters, data: Data) -> SheetOut:
        scope, opponent = f
        store = data.answers.store
        spots = (
            matchup_service.counters(store, scope.window, scope.team, opponent) if opponent else []
        )
        return labelled(data, sheet_service.build(data.answers, scope, spots), scope)

    return api
