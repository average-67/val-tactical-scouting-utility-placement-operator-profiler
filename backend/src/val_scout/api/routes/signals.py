from typing import Annotated

from fastapi import APIRouter, Response
from fastapi import Path as PathParam

from val_scout.api.deps import (
    Answers,
    Applicable,
    CatalogDep,
    HistoryCutFilter,
    HistoryFilters,
    HistoryRowFilter,
    Policy,
    WindowFilters,
)
from val_scout.api.params import Team
from val_scout.api.responses import ERRORS, reply, scoped
from val_scout.core.errors import NotFound
from val_scout.core.windows import ALL
from val_scout.dao.answers import AnswerKey
from val_scout.schemas.enums import ErrorCode, Feature
from val_scout.schemas.flags import FlagsOut
from val_scout.schemas.history import HistoryOut, StoredHistory
from val_scout.schemas.replay import ReplayOut, StoredReplay
from val_scout.schemas.review import ReviewOut, StoredReview
from val_scout.schemas.spots import SpotsOut
from val_scout.services import counters as counters_service
from val_scout.services import history as history_service

SeriesKey = Annotated[
    str,
    PathParam(
        max_length=80,
        description="A series key from /history, `date-team-team`. Unknown: 404.",
        examples=["2025-03-01-cloud9-sentinels"],
    ),
]


def _series[T: ReplayOut | ReviewOut](stored: list[T], key: str) -> T:
    found = next((r for r in stored if r.key == key), None)
    if found is None:
        raise NotFound(ErrorCode.not_found, series=key)
    return found


def router() -> APIRouter:
    api = APIRouter(prefix="/api/teams/{team}", tags=["team"], dependencies=[Applicable])

    @api.get(
        "/flags",
        response_model=FlagsOut,
        summary="Show the calls about a team that held up",
        description="Decision: which habits to plan against first.\n\n"
        "Every tested call that held up in later games (its row in /api/accuracy says "
        "`holds_up`), composed from the stored answers of the window: the Operator held in 30%+ "
        "of a side's rounds (8+ rounds), one agent holding it in 30%+ of the rounds held, a map "
        "banned first in 50%+ of 4+ series (an event window only), and the map the opponents' "
        "first ban takes (`protect_*`, count of total series, beside the league's). `kind` names "
        "the "
        "call and its accuracy row. The list can be empty.",
        responses=ERRORS,
    )
    def flags(f: WindowFilters, answers: Answers, catalog: CatalogDep) -> Response:
        page = answers.page(counters_service.READS, f.team, f.window)
        found = counters_service.from_answers(
            page.get,
            counters_service.claims_of(answers.get(Feature.accuracy)),
            event=catalog.is_event(f.team, f.window),
        )
        if found is None:
            raise NotFound(ErrorCode.no_games_in_window, team=f.team, window=f.window)
        return scoped(FlagsOut, found, catalog, f)

    _record_routes(api)
    return api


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
        "that match; `how` says what the team did with `agent`, so the list holds exactly the "
        "maps a count beside that agent holds; `spot` (a cell of /spots, with `ability` to "
        "narrow) and `ability` keep the maps of that row's `games` (up to 20 newest) and need "
        "`map`. `record` and `series_record` count what is listed. History, never a forecast.",
        responses=ERRORS,
    )
    def history(
        f: HistoryFilters,
        found: HistoryCutFilter,
        row: HistoryRowFilter,
        answers: Answers,
        catalog: CatalogDep,
    ) -> Response:
        stored = StoredHistory.model_validate(
            answers.read(AnswerKey.of(Feature.history, team=f.team, window=ALL))
        )
        games = None
        if row.spot is not None or row.ability:
            key = AnswerKey.of(Feature.spots, team=f.team, window=f.window, map=found.map)
            spots = SpotsOut.model_validate(answers.read(key))
            games = history_service.spot_games(spots, row.spot, row.ability)
        out = history_service.cut(stored, f.window, found.opponent, found.map, found.who, games)
        count = catalog.maps_in(f.team, f.window, found.map)
        return reply(
            out.model_copy(update={"window": catalog.window(f.team, f.window), "games": count})
        )

    @api.get(
        "/replay/{series}",
        response_model=ReplayOut,
        summary="Replay one series' veto and agents against our calls",
        description="Decision: would their history have named what was played, step by step?\n\n"
        "`series` is a `key` of /history with `replay` true. `steps`: the plan's five steps, each "
        "called from the two teams' earlier series and the real bans and picks before it: the "
        "map named, the map played, whether it was a hit and the running hit count "
        "count/total. Counted from the record; the first ban in the meta window is tested "
        "(`verdict` habit), the rest is history. `maps`: the team's agents on each map, called "
        "player by player from its last five there. A series without a replay: 404.",
        responses=ERRORS,
    )
    def replay(team: Team, series: SeriesKey, policy: Policy, answers: Answers) -> Response:
        policy.team(team)
        stored = StoredReplay.model_validate(
            answers.read(AnswerKey.of(Feature.replay, team=team, window=ALL))
        )
        return reply(_series(stored.series, series))

    @api.get(
        "/review/{series}",
        response_model=ReviewOut,
        summary="Score one series' sheet lines on the maps it played",
        description="Decision: did the lines of the sheet hold in the series that was played?\n\n"
        "`series` is a `key` of /history with `review` true: the team's lines as they stood "
        "before it: a spot (ability, 6 m square, side, map) with 6+ rounds from 3+ series and "
        "25%+ of the side's rounds, each marked held when it was cast there in at least one round "
        "of the played map, with its history count/total and the league's guess beside it. A "
        "series without lines: 404.",
        responses=ERRORS,
    )
    def review(team: Team, series: SeriesKey, policy: Policy, answers: Answers) -> Response:
        policy.team(team)
        stored = StoredReview.model_validate(
            answers.read(AnswerKey.of(Feature.review, team=team, window=ALL))
        )
        return reply(_series(stored.series, series))
