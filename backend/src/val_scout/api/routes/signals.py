from typing import Annotated

from fastapi import APIRouter, Query, Response

from val_scout.api.deps import (
    Answers,
    CatalogDep,
    HistoryCutFilter,
    HistoryFilters,
    Policy,
    WindowFilters,
)
from val_scout.api.params import Team
from val_scout.api.responses import ERRORS, reply, scoped
from val_scout.core.errors import NotFound
from val_scout.core.windows import ALL
from val_scout.dao.answers import AnswerKey
from val_scout.schemas.counters import FlagsOut
from val_scout.schemas.enums import ErrorCode, Feature
from val_scout.schemas.history import HistoryOut, StoredHistory
from val_scout.schemas.replay import ReplayIndexOut, ReplayOut, StoredReplay
from val_scout.schemas.review import ReviewIndexOut, ReviewOut, StoredReview
from val_scout.schemas.scope import ScopeOut
from val_scout.schemas.veto import ProtectOut
from val_scout.services import counters as counters_service
from val_scout.services import history as history_service
from val_scout.services import replay as replay_service
from val_scout.services import review as review_service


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

    _record_routes(api)
    return api


SeriesKey = Annotated[
    str | None,
    Query(
        alias="series",
        max_length=80,
        description="A series key from /history, `date-team-team`. Unset: the index.",
        examples=["2025-03-01-cloud9-sentinels"],
    ),
]


def _record_routes(api: APIRouter) -> None:
    @api.get(
        "/history",
        response_model=HistoryOut,
        summary="List one team's series and maps with their vetoes and scores",
        description="Decision: what this team played, series by series; with `opponent` the "
        "meetings of two teams.\n\n"
        "Series newest first, each with its date, opponent, score, recorded veto and maps: "
        "result, rounds, who picked the map and the agents of both teams. `window` defaults to "
        "all games. `opponent`, `map` and `agent` (played by either team) keep only the maps "
        "that match; `record` and `series_record` count what is listed. History, never a "
        "forecast.",
        responses=ERRORS,
    )
    def history(
        f: HistoryFilters, found: HistoryCutFilter, answers: Answers, catalog: CatalogDep
    ) -> Response:
        stored = StoredHistory.model_validate(
            answers.read(AnswerKey.of(Feature.history, team=f.team, window=ALL))
        )
        out = history_service.cut(stored, f.window, found.opponent, found.map, found.agent)
        counted = ScopeOut(
            window=f.window,
            played=catalog.maps_in(f.team, f.window, found.map),
            map=found.map,
            opponent=found.opponent,
            agent=found.agent,
        )
        return reply(out.model_copy(update={"scope": counted}))

    @api.get(
        "/replay",
        response_model=ReplayOut | ReplayIndexOut,
        summary="Replay one series' veto against the plan",
        description="Decision: would the veto plan have named what was played, step by step?\n\n"
        "With `series` (a `key` of /history with `replay` true) the plan's five steps as they "
        "stood before the series, from the two teams' earlier series only: the map named, the "
        "map played, whether it was a hit and the running hit count x/n. Without `series`, the "
        "series that can be replayed. Counted from the record; the plan's first ban in the "
        "meta window is tested (`verdict` habit), the rest is history.",
        responses=ERRORS,
    )
    def replay(team: Team, policy: Policy, answers: Answers, series: SeriesKey = None) -> Response:
        policy.team(team)
        stored = StoredReplay.model_validate(
            answers.read(AnswerKey.of(Feature.replay, team=team, window=ALL))
        )
        if series is None:
            return reply(replay_service.index(stored))
        found = next((r for r in stored.series if r.key == series), None)
        if found is None:
            raise NotFound(ErrorCode.not_found, series=series)
        return reply(found)

    @api.get(
        "/review",
        response_model=ReviewOut | ReviewIndexOut,
        summary="Score one series' sheet lines on the maps it played",
        description="Decision: did the lines of the sheet hold in the series that was played?\n\n"
        "With `series` (a `key` of /history) the team's lines as they stood before it: a spot "
        "(ability, 6 m square, side, map) with 6+ rounds from 3+ series and 25%+ of the side's "
        "rounds, each marked held when it was cast there in at least one round of the played "
        "map, with its history x/n and the league's guess beside it. Without `series`, the "
        "series that have lines. The marker and `test` come from `/api/reference`.",
        responses=ERRORS,
    )
    def review(team: Team, policy: Policy, answers: Answers, series: SeriesKey = None) -> Response:
        policy.team(team)
        stored = StoredReview.model_validate(
            answers.read(AnswerKey.of(Feature.review, team=team, window=ALL))
        )
        if series is None:
            return reply(review_service.index(stored))
        found = next((r for r in stored.series if r.key == series), None)
        if found is None:
            raise NotFound(ErrorCode.not_found, series=series)
        return reply(found)
