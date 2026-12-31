from typing import Annotated

from fastapi import APIRouter, Path

from val_scout.api.deps import (
    Applicable,
    Data,
    HistoryFilters,
    HistoryRowFilter,
    HistoryWhoFilter,
    Policy,
    WindowFilters,
)
from val_scout.api.params import SeriesKey, Team
from val_scout.api.responses import ERRORS
from val_scout.api.routes.composed import flags_of
from val_scout.core.errors import NotFound
from val_scout.schemas.enums import ErrorCode
from val_scout.schemas.matches.history import HistoryOut
from val_scout.schemas.matches.one_game import OneGameOut, OneRoundOut
from val_scout.schemas.matches.replay import ReplayOut
from val_scout.schemas.matches.review import ReviewOut
from val_scout.schemas.matchup.flags import FlagsOut
from val_scout.services.live.answers import OVERVIEW, SPOTS
from val_scout.services.matches import history as history_service
from val_scout.services.matches import review as review_service
from val_scout.services.matches.slices import Slice

GameNumber = Annotated[int, Path(ge=1, le=5, description="Map of the series, 1-5.")]
RoundNumber = Annotated[int, Path(ge=1, le=99, description="Round of the map, from 1.")]


def router() -> APIRouter:
    api = APIRouter(prefix="/api/teams/{team}", tags=["team"], dependencies=[Applicable])

    @api.get(
        "/flags",
        summary="Show the calls about a team that held up",
        description="Decision: which habits to plan against first.\n\n"
        "Every tested call that held up in later games (its row in /api/accuracy says "
        "`holds_up`), composed from the answers of the window: the Operator held in 30%+ "
        "of a side's rounds (8+ rounds), one agent holding it in 30%+ of the rounds held, a map "
        "banned first in 50%+ of 4+ series (an event window only), and the map the opponents' "
        "first ban takes (`protect_*`, count of total series, beside the league's). `kind` names "
        "the "
        "call and its accuracy row. The list can be empty.",
        responses=ERRORS,
    )
    def flags(f: WindowFilters, data: Data) -> FlagsOut:
        return flags_of(data, f)

    _record_routes(api)
    _match_routes(api)
    return api


def _record_routes(api: APIRouter) -> None:
    @api.get(
        "/history",
        summary="List one team's series and maps with their vetoes and scores",
        description="Decision: what this team played, series by series; with `opponent` the "
        "meetings of two teams.\n\n"
        "Series newest first, each with its date, opponent, score, recorded veto and maps: "
        "result, rounds, who picked the map and the agents of both teams. `window` defaults to "
        "all games. `opponent`, `map` and `agent` (played by either team) keep only the maps "
        "that match; `how` says what the team did with `agent`, so the list holds exactly the "
        "maps a count beside that agent holds; `spot` (a cell of /spots, with `ability` to "
        "narrow) and `ability` keep the maps of that row's `games` (up to 20 newest) and need "
        "`map`. `record` counts the listed maps the team won. History, never a forecast.",
        responses=ERRORS,
    )
    def history(
        f: HistoryFilters, who: HistoryWhoFilter, row: HistoryRowFilter, data: Data
    ) -> HistoryOut:
        whole = Slice(f.team, f.window, f.map)
        refs = None
        if row.spot is not None or row.ability:
            refs = history_service.spot_games(
                data.answers.read(SPOTS, whole), row.spot, row.ability
            )
        return data.answers.history(f, who, refs).model_copy(
            update={
                "window": data.catalog.window(f.team, f.window),
                "games": OVERVIEW.games(data.answers.store, whole),
            }
        )

    @api.get(
        "/replay/{series}",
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
    def replay(team: Team, series: SeriesKey, policy: Policy, data: Data) -> ReplayOut:
        found = data.replays.find(policy.team(team), series)
        if found is None:
            raise NotFound(ErrorCode.not_found, series=series)
        return found

    @api.get(
        "/review/{series}",
        summary="Score one series' sheet lines on the maps it played",
        description="Decision: did the lines of the sheet hold in the series that was played?\n\n"
        "`series` is a `key` of /history with `review` true: the team's lines as they stood "
        "before it: a spot (ability, 6 m square, side, map) with 6+ rounds from 3+ series and "
        "25%+ of the side's rounds, each marked held when it was cast there in at least one round "
        "of the played map, with its history count/total and the league's guess beside it. A "
        "series without lines: 404.",
        responses=ERRORS,
    )
    def review(team: Team, series: SeriesKey, policy: Policy, data: Data) -> ReviewOut:
        found = review_service.build(data.answers.store, policy.team(team), series)
        if found is None:
            raise NotFound(ErrorCode.not_found, series=series)
        return found


def _match_routes(api: APIRouter) -> None:
    @api.get(
        "/matches/{series}/{game_number}",
        summary="Show one map: what both teams bought each round",
        description="Decision: how did this map go, and which buys won it?\n\n"
        "`series` is the `key` of a /history row and `game_number` one of its maps. Per round "
        "both teams' buy, loadout value and guns; empty without round detail (`detail` false). "
        "An unknown key or map: 404.",
        responses=ERRORS,
    )
    def one_game(
        team: Team, series: SeriesKey, game_number: GameNumber, policy: Policy, data: Data
    ) -> OneGameOut:
        found = data.answers.game(policy.team(team), series, game_number)
        if found is None:
            raise NotFound(
                ErrorCode.no_games_in_window, team=team, series=series, game_number=game_number
            )
        return found

    @api.get(
        "/matches/{series}/{game_number}/rounds/{number}",
        summary="Play one round back on the map",
        description="Decision: how did this round play out, and where was it won?\n\n"
        "`series` and `game_number` as in /matches/{series}/{game_number}, `number` one of its "
        "rounds. Where the ten players went, the kills, the utility and the spike, each with its "
        "second of the round. Places are rounded to a coarse grid of the map. An unknown round or "
        "one without round detail: 404.",
        responses=ERRORS,
    )
    def one_round(  # noqa: PLR0913, PLR0917
        team: Team,
        series: SeriesKey,
        game_number: GameNumber,
        number: RoundNumber,
        policy: Policy,
        data: Data,
    ) -> OneRoundOut:
        found = data.answers.round(policy.team(team), series, game_number, number)
        if found is None:
            raise NotFound(
                ErrorCode.no_round_detail,
                team=team,
                series=series,
                game_number=game_number,
                round=number,
            )
        return found
