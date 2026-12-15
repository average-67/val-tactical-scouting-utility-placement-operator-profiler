from fastapi import APIRouter, Response

from val_scout.api.deps import Answers, CatalogDep, WindowFilters
from val_scout.api.responses import ERRORS, scoped
from val_scout.core.errors import NotFound
from val_scout.schemas.counters import FlagsOut
from val_scout.schemas.enums import ErrorCode, Feature
from val_scout.schemas.veto import ProtectOut
from val_scout.services import counters as counters_service


def router() -> APIRouter:
    api = APIRouter(prefix="/api/teams/{team}", tags=["team"])

    @api.get(
        "/protect",
        response_model=ProtectOut,
        summary="Show the maps of the team the opponents' first ban tends to take",
        description="Decision: which of our best maps to expect banned.\n\n"
        "`team` is the team whose maps are at risk (usually our own). Its best map by win rate "
        "and its most played map within its latest vetoed series, each with how often the "
        "opponent's first ban was that map (x/n series) beside the league's first-ban rate of "
        "the same map. Counted from the recorded veto steps, which exist for few events: a "
        "thin sample, and `evidence` comes from the held-out test (`test`). With no vetoed "
        "series: 404 (`not_recorded` or `no_games_in_window`).",
        responses=ERRORS,
    )
    def protect(f: WindowFilters, answers: Answers, catalog: CatalogDep) -> Response:
        return scoped(ProtectOut, answers.read(f.key(Feature.protect)), catalog, f)

    @api.get(
        "/flags",
        response_model=FlagsOut,
        summary="Show the habits of a team that cleared the flag threshold",
        description="Decision: which habits to plan against first.\n\n"
        "One rule for every line: a share of 30%+ over 8+ rounds (a map banned first: 50%+ over "
        "4+ series, a spot: 60%+ and above the league). Composed from the stored answers of the "
        "window. Each row carries its x/n, the league's, and the evidence of its own held-out "
        "test: the Operator hold on a side and the Operator agent repeat across events "
        "(`repeats`) when `test` says so in /api/reference; a spot is history, a first ban "
        "repeats only in an event window.",
        responses=ERRORS,
    )
    def flags(f: WindowFilters, answers: Answers, catalog: CatalogDep) -> Response:
        page = answers.page(counters_service.READS, f.team, f.window)
        found = counters_service.from_answers(
            page.get,
            catalog.maps(),
            counters_service.claims_of(answers.get(Feature.reference)),
            event=catalog.is_event(f.team, f.window),
        )
        if found is None:
            raise NotFound(ErrorCode.no_games_in_window, team=f.team, window=f.window)
        return scoped(FlagsOut, FlagsOut(suggestions=found.suggestions), catalog, f)

    return api
