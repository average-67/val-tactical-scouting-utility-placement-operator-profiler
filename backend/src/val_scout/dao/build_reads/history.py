# What the match history reads: every kept map with its series, opponent and score, the series
# that exist, and the veto steps. `u` is the all-window units subquery.

from typing import TYPE_CHECKING

from sqlalchemy import and_, select

from val_scout.dao.build_reads.sources import game_team, loadouts, series_team

if TYPE_CHECKING:
    from collections.abc import Sequence

    from sqlalchemy import Connection, Row, Subquery


# per kept team-map: game, series, team, opponent, number in the series, map, start, result, event
# and the rounds the team and its opponent won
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
        .join_from(game_team, u, and_(gt.game_id == u.c.game_id, gt.team_id == u.c.team_id))
        .order_by(gt.started_at, gt.series_id, gt.game_number, gt.game_id, gt.team_id)
    )
    return conn.execute(query).all()


# every series of every team: series, team, opponent, start, event, maps won and lost
def series(conn: Connection) -> Sequence[Row]:
    st = series_team.c
    query = select(
        st.series_id, st.team_id, st.opp_id, st.started_at, st.event, st.maps_won, st.maps_lost
    ).order_by(st.started_at, st.series_id, st.team_id)
    return conn.execute(query).all()


# the agents each team played on each kept map: (game, team, agent)
def agents(conn: Connection, u: Subquery) -> Sequence[Row]:
    lo = loadouts.c
    query = (
        select(lo.game_id, lo.team_id, lo.agent)
        .distinct()
        .join_from(loadouts, u, and_(lo.game_id == u.c.game_id, lo.team_id == u.c.team_id))
        .where(lo.agent.is_not(None))
        .order_by(lo.game_id, lo.team_id, lo.agent)
    )
    return conn.execute(query).all()
