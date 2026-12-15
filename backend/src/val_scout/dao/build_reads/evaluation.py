# The repeat tests' reads of the kept units `u` (the all-window units subquery).

from typing import TYPE_CHECKING

from sqlalchemy import and_, select

from val_scout.dao.build_schema import comps, loadouts

if TYPE_CHECKING:
    from collections.abc import Sequence

    from sqlalchemy import Connection, Row, Subquery


def unit_comps(conn: Connection, u: Subquery) -> Sequence[Row]:
    c = comps.c
    query = (
        select(u.c.team_id, u.c.game_id, u.c.map, c.comp)
        .join_from(comps, u, and_(c.game_id == u.c.game_id, c.team_id == u.c.team_id))
        .order_by(u.c.team_id, u.c.game_id)
    )
    return conn.execute(query).all()


def unit_games(conn: Connection, u: Subquery) -> Sequence[Row]:
    return conn.execute(select(u.c.team_id, u.c.game_id, u.c.started_at, u.c.map)).all()


def game_series(conn: Connection, u: Subquery) -> Sequence[Row]:
    return conn.execute(select(u.c.game_id, u.c.series_id)).all()


# one row per player and kept map: who played which agent, with the map's series, event and start
def player_maps(conn: Connection, u: Subquery) -> Sequence[Row]:
    lo = loadouts.c
    query = (
        select(
            u.c.game_id,
            u.c.team_id,
            u.c.series_id,
            u.c.event,
            u.c.map,
            u.c.started_at,
            lo.player_id,
            lo.agent,
        )
        .distinct()
        .join_from(loadouts, u, and_(lo.game_id == u.c.game_id, lo.team_id == u.c.team_id))
        .where(lo.agent.is_not(None))
        .order_by(u.c.started_at, u.c.game_id, u.c.team_id, lo.player_id)
    )
    return conn.execute(query).all()


# every kept team-game with its series, event and start: what the by-event tests cut on
def team_games(conn: Connection, u: Subquery) -> Sequence[Row]:
    return conn.execute(
        select(u.c.game_id, u.c.team_id, u.c.series_id, u.c.event, u.c.started_at).order_by(
            u.c.started_at, u.c.game_id, u.c.team_id
        )
    ).all()


def unit_results(conn: Connection, u: Subquery) -> Sequence[Row]:
    return conn.execute(
        select(u.c.team_id, u.c.series_id, u.c.started_at, u.c.map, u.c.won).order_by(
            u.c.started_at, u.c.game_id, u.c.team_id
        )
    ).all()
