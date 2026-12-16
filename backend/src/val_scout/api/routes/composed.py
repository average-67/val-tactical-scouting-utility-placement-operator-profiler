# The routes composed at request time from stored answers; `team.py` holds the ones that read one.

from typing import TYPE_CHECKING

from fastapi import APIRouter, Response

from val_scout.api.deps import (
    Answers,
    CatalogDep,
    MatchupFilters,
    SheetFilters,
    TeamPair,
    VetoPairFilters,
)
from val_scout.api.params import GoneQuery
from val_scout.api.policy import Filters, Matchup
from val_scout.api.responses import NOT_FOUND, problem, reply, scoped
from val_scout.core.errors import NotFound
from val_scout.schemas.counters import FlagCountersOut
from val_scout.schemas.enums import ErrorCode, Feature
from val_scout.schemas.matchup import Counter, CountersOut, MatchupOut
from val_scout.schemas.overview import OverviewOut
from val_scout.schemas.rating import WinEstimate
from val_scout.schemas.sheet import SheetOut
from val_scout.schemas.veto import VetoOut, VetoPlanOut
from val_scout.services import counters as counters_service
from val_scout.services import matchup as matchup_service
from val_scout.services import rating as rating_service
from val_scout.services import sheet as sheet_service
from val_scout.services.veto import plan as veto_plan_service

if TYPE_CHECKING:
    from val_scout.api.policy import VetoPair
    from val_scout.dao.catalog import Catalog

PAIR_ERRORS = NOT_FOUND | problem(
    422,
    "invalid input; no opponent; the opponent is the team (`same_team`), has no game in "
    "window, or window is Last N",
    ErrorCode.invalid_request,
    ErrorCode.invalid_opponent,
    ErrorCode.same_team,
)


SHEET_ERRORS = NOT_FOUND | problem(
    422,
    "invalid input; the opponent is the team (`same_team`), has no game in the window, "
    "or the window is Last N",
    ErrorCode.invalid_request,
    ErrorCode.invalid_opponent,
    ErrorCode.same_team,
)


def _matchup(answers: Answers, f: Matchup) -> MatchupOut:
    def get(feature: Feature, team: str, opponent: str | None) -> object:
        return answers.get(feature, team=team, window=f.window, opponent=opponent)

    found = matchup_service.from_answers(get, f.team, f.opponent)
    if found is None:
        raise NotFound(ErrorCode.no_games_in_window, team=f.team, window=f.window)
    return found.model_copy(update={"win": _win(answers, f.team, f.opponent)})


def _win(answers: Answers, team: str, opponent: str) -> WinEstimate | None:
    return rating_service.from_answers(
        lambda key: answers.get(Feature.rating, team=key), team, opponent
    )


# no stored veto for a team is `no_data` in the plan, not a 404
def _veto_plan(
    answers: Answers, catalog: Catalog, f: VetoPair, gone: tuple[str, ...]
) -> VetoPlanOut:
    def read(team: str, window: str) -> VetoOut | None:
        found = answers.get(Feature.veto, team=team, window=window, map=None)
        return VetoOut.model_validate(found) if found else None

    return veto_plan_service.compose(
        read(f.team, f.team_window),
        read(f.opponent, f.opponent_window),
        team_window=veto_plan_service.PlanWindow(
            f.team_window, f.team_window == catalog.meta_window(f.team)
        ),
        opponent_window=veto_plan_service.PlanWindow(
            f.opponent_window, f.opponent_window == catalog.meta_window(f.opponent)
        ),
        gone=gone,
    )


# the spot counters: the matchup's rows with an opponent, the team's own spots without
def _spots(answers: Answers, f: Filters | Matchup) -> list[Counter]:
    if isinstance(f, Matchup):
        return _matchup(answers, f).counters
    stored = answers.get(Feature.counters, team=f.team, window=f.window)
    return matchup_service.with_near(CountersOut.model_validate(stored) if stored else None, None)


# without an opponent the sheet leaves out the counters, the one part aimed at it
def _sheet(answers: Answers, f: Filters | Matchup) -> SheetOut:
    counters = _matchup(answers, f).counters if isinstance(f, Matchup) else []
    overview = OverviewOut.model_validate(answers.read(f.key(Feature.overview)))
    page = answers.page(sheet_service.READS, f.team, f.window)
    return sheet_service.from_answers(page.get, overview, counters)


def router() -> APIRouter:
    api = APIRouter(prefix="/api/teams/{team}", tags=["team"])

    @api.get(
        "/veto/plan",
        response_model=VetoPlanOut,
        summary="Suggest a veto order against one opponent",
        description="Decision: whom to ban and pick first, which map is left as the decider.\n\n"
        "Composed from the two teams' stored veto answers (history, x/n series), with "
        "`window` unset each read in its own meta window, else its latest season; with it, both "
        "in it (`team_window`, `opponent_window` say which): the team's first "
        "ban, the opponent's, the team's pick, the opponent's pick, the likely decider. Only a "
        "first ban in the meta window was tested to repeat (`evidence` repeats); the rest is "
        "history, and so is a step that `gone` moved to another map. A step with no map is "
        "history; a team without a stored veto has no step. "
        "Opponent required; the team banning first is `team`. `gone` (repeated) names maps already "
        "out of the pool: no step names them (the what-if of /veto `after`).",
        responses=PAIR_ERRORS,
    )
    def veto_plan(
        f: VetoPairFilters, answers: Answers, catalog: CatalogDep, gone: GoneQuery = None
    ) -> Response:
        for name in gone or []:
            if name not in catalog.maps():
                raise NotFound(ErrorCode.map_not_found, map=name)
        return reply(_veto_plan(answers, catalog, f, tuple(gone or [])))

    @api.get(
        "/counters",
        response_model=FlagCountersOut,
        summary="Suggest counters from the team's strongest habits",
        description="Decision: what to prepare against them.\n\n"
        "Flags composed from the stored answers of the window (the meta window when "
        "unset): the Operator held in 30%+ of a side's rounds (8+ rounds), one agent holding it "
        "in 30%+ of the rounds held, a spot (one ability from one place) in 60%+ of the rounds "
        "on its agent and above the league's, a map banned first in 50%+ of 4+ series. Each "
        "carries its x/n and the evidence of its own held-out test (`test`); a habit under the "
        "floor or the share is left out, so the list can be empty. A first ban counts as tested "
        "only in an event window, a spot is history. The same flags as /flags. "
        "`counters` are the spot counters of /matchup (the same rows): with `opponent`, the "
        "abilities it cast near each of the team's defense spots; without, the spots alone.",
        responses=SHEET_ERRORS,
    )
    def counters(f: SheetFilters, answers: Answers, catalog: CatalogDep) -> Response:
        page = answers.page(counters_service.READS, f.team, f.window)
        found = counters_service.from_answers(
            page.get,
            catalog.maps(),
            counters_service.claims_of(answers.get(Feature.reference)),
            event=catalog.is_event(f.team, f.window),
        )
        if found is None:
            raise NotFound(ErrorCode.no_games_in_window, team=f.team, window=f.window)
        both = FlagCountersOut(flags=found.flags, counters=_spots(answers, f))
        return scoped(FlagCountersOut, both, catalog, f)

    @api.get(
        "/win-chance",
        response_model=WinEstimate,
        summary="The chance of winning one map against an opponent",
        description="Decision: how strong the two teams are against each other before the "
        "veto.\n\nFrom both teams' map results up to their latest map, over every window "
        "(`window` is not a cut). `chance` is `team`'s chance on a map; `records` the maps "
        "behind each rating; `ready` is false under 10 maps each; `band` points to "
        "/api/reference `win_bands`. Never a ranking of teams.",
        responses=PAIR_ERRORS,
    )
    def win_chance(pair: TeamPair, answers: Answers) -> Response:
        found = _win(answers, *pair)
        if found is None:
            raise NotFound(ErrorCode.no_games_in_window, team=pair[0])
        return reply(found)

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
        "Per map of the active pool (`pool` of /veto) the team played in the window, most played "
        "first: its veto shares, pistol and post-plant "
        "rounds won, top comp, the Operator on the map, the 3 busiest setups (most casts before "
        "20 s) and the 3 counters of /matchup. The stored overview, veto, Operator, habits, "
        "spots and matchup answers on one page, nothing counted anew. Without `opponent` the "
        "counters are left out (empty lists), the rest is the same.",
        responses=SHEET_ERRORS,
    )
    def sheet(f: SheetFilters, answers: Answers, catalog: CatalogDep) -> Response:
        return scoped(SheetOut, _sheet(answers, f), catalog, f)

    return api
