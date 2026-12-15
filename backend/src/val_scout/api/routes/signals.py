from fastapi import APIRouter, Response

from val_scout.api.deps import Answers, CatalogDep, WindowFilters
from val_scout.api.responses import ERRORS, scoped
from val_scout.schemas.enums import Feature
from val_scout.schemas.veto import ProtectOut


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

    return api
