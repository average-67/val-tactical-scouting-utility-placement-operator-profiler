from typing import TYPE_CHECKING

from sqlalchemy import func, select

from val_scout.core.abilities import NOT_UTILITY
from val_scout.dao.build_reads.joins import in_game, in_round
from val_scout.dao.build_reads.sources import (
    casts,
    comps,
    detail_team_round,
    game_team,
    games,
    series_team,
    team_round,
)

if TYPE_CHECKING:
    from collections.abc import Sequence

    from sqlalchemy import Connection, Row, Subquery


# (game, series, team, opponent, number in series, map, start, result, event, rounds won,
# opponent rounds won)
def maps(conn: Connection, u: Subquery) -> Sequence[Row]:
    gt = game_team.c
    query = (
        select(
            gt.game_id,
            gt.series_id,
            gt.team_id,
            gt.opp_id,
            gt.game_number,
            gt.map,
            gt.started_at,
            gt.won,
            gt.event,
            gt.score,
            gt.opp_score,
        )
        .join_from(game_team, u, in_game(gt, u))
        .order_by(gt.started_at, gt.series_id, gt.game_number, gt.game_id, gt.team_id)
    )
    return conn.execute(query).all()


# (series, team, opponent, start, event, maps won, maps lost)
def series(conn: Connection) -> Sequence[Row]:
    st = series_team.c
    query = select(
        st.series_id, st.team_id, st.opp_id, st.started_at, st.event, st.maps_won, st.maps_lost
    ).order_by(st.started_at, st.series_id, st.team_id)
    return conn.execute(query).all()


# each row: game, team, comp (agents, space between): the comps /habits counts, on every source
def lineups(conn: Connection, u: Subquery) -> Sequence[Row]:
    c = comps.c
    query = (
        select(c.game_id, c.team_id, c.comp)
        .join_from(comps, u, in_game(c, u))
        .order_by(c.game_id, c.team_id)
    )
    return conn.execute(query).all()


# the series start is selected because the round chance reads rounds of earlier days only
def team_rounds(conn: Connection) -> Sequence[Row]:
    tr = team_round.c
    query = (
        select(
            tr.game_id,
            tr.round,
            tr.team_id,
            tr.side,
            tr.won,
            tr.buy,
            func.max(tr.win_type).over(partition_by=(tr.game_id, tr.round)).label("win_type"),
            games.c.series_id,
            games.c.started_at,
        )
        .join_from(team_round, games, tr.game_id == games.c.game_id)
        .order_by(tr.game_id, tr.round, tr.team_id)
    )
    return conn.execute(query).all()


def map_casts(conn: Connection) -> Sequence[Row]:
    c = casts.c
    n, rounds = func.count().label("casts"), func.count(c.round.distinct()).label("rounds")
    query = (
        select(c.game_id, c.team_id, c.ability, func.min(c.agent).label("agent"), n, rounds)
        .join_from(casts, detail_team_round, in_round(c))
        .where(c.ability.not_in(sorted(NOT_UTILITY)))
        .group_by(c.game_id, c.team_id, c.ability)
        .order_by(c.game_id, c.team_id, n.desc(), rounds.desc(), c.ability)
    )
    return conn.execute(query).all()
