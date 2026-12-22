# Rates forecast event by event, each from the games before the event (`event_holdout.py`).

from typing import TYPE_CHECKING

from val_scout.core.rules import (
    EARLY_CAST_SECONDS,
    ECONOMY_ACROSS_TEST,
    PACE_ACROSS_TEST,
    shrink_of,
)
from val_scout.dao.build_reads import evaluation as evaluation_reads
from val_scout.evaluate.event_holdout import Row, holdout
from val_scout.evaluate.family import settle
from val_scout.evaluate.notes import feature_note
from val_scout.evaluate.walk import game_counts, games_info
from val_scout.schemas.enums import HabitKey, Side
from val_scout.services.operator import timing as operator_timing

if TYPE_CHECKING:
    from collections.abc import Iterable, Mapping

    from sqlalchemy import Connection, Subquery

    from val_scout.schemas.evaluation import FeatureNote, RepeatNote

LIGHT_LEAST = 4  # earlier rounds a team needs before its own light-buy rate forecasts
ACROSS_LEAST = 20  # earlier rounds a team needs before its own rate forecasts an event
ECONOMY_PRIOR = 100  # rounds of the league's rate in a team's round win rate on one buy
EARLY_LEAST = 50  # earlier casts a team-side needs before its own share forecasts an event
WINDOW_LEAST = 8  # earlier rounds a team needs on a map and window before its own rate forecasts
PACE_ACROSS_LABEL = (
    "pace on attack, forecast event by event from the games before the event: the team's rate "
    "shrunk with the served k against the league's, Brier skill over rounds (teams with "
    f"{ACROSS_LEAST}+ earlier rounds)"
)
ECONOMY_ACROSS_LABEL = (
    "round win rate by buy kind, forecast event by event from the games before the event: "
    "the team's rate on the buy shrunk with 100 rounds against the league's on it, Brier skill "
    f"over rounds (team and buy with {ACROSS_LEAST}+ earlier rounds)"
)


def _team_rows(conn: Connection, u: Subquery, found: Iterable[tuple]) -> list[Row]:
    info = games_info(conn, u)
    return [
        Row(game, *info[game, team], team, "", x, n)
        for (game, team), (x, n) in game_counts(found).items()
        if (game, team) in info
    ]


def light_buy(conn: Connection, u: Subquery, per_game: Mapping) -> RepeatNote:
    played = _team_rows(conn, u, per_game[HabitKey.light_buy])
    return holdout(played, shrink_of(HabitKey.light_buy), LIGHT_LEAST)


def _pace(conn: Connection, u: Subquery, per_game: Mapping) -> RepeatNote:
    attack = [r for r in per_game[HabitKey.pace] if r[3] == Side.attacker]
    played = _team_rows(conn, u, attack)
    return holdout(played, shrink_of(HabitKey.pace, Side.attacker), ACROSS_LEAST)


def _economy(conn: Connection, u: Subquery) -> RepeatNote:
    info = games_info(conn, u)
    buys = [
        Row(game, *info[game, team], f"{team}/{buy}", buy, int(won or 0), n)
        for game, team, buy, won, n in evaluation_reads.buy_games(conn, u)
        if (game, team) in info
    ]
    return holdout(buys, ECONOMY_PRIOR, ACROSS_LEAST)


def run(conn: Connection, u: Subquery, per_game: Mapping) -> list[FeatureNote]:
    return settle(
        [
            feature_note(_pace(conn, u, per_game), PACE_ACROSS_TEST, PACE_ACROSS_LABEL),
            feature_note(_economy(conn, u), ECONOMY_ACROSS_TEST, ECONOMY_ACROSS_LABEL),
        ]
    )


def operator_windows(conn: Connection, u: Subquery) -> RepeatNote:
    info = games_info(conn, u)
    found = [
        Row(game, *info[game, team], f"{team}/{m}/{i}", f"{m}/{i}", x, n)
        for m in sorted({m for *_, m in evaluation_reads.unit_games(conn, u)})
        for (team, game, i), (x, n) in operator_timing.game_stances(conn, m).items()
        if (game, team) in info
    ]
    return holdout(found, ECONOMY_PRIOR, WINDOW_LEAST)


def utility_timing(conn: Connection, u: Subquery) -> RepeatNote:
    info = games_info(conn, u)
    found = [
        Row(game, *info[game, team], f"{team}/{side}", side, int(x or 0), n)
        for game, team, side, x, n in evaluation_reads.early_casts(conn, u, EARLY_CAST_SECONDS)
        if (game, team) in info
    ]
    return holdout(found, ECONOMY_PRIOR, EARLY_LEAST)
