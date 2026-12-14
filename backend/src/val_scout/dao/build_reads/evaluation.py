# The repeat tests' reads of the kept units `u` (the all-window units subquery).

from typing import TYPE_CHECKING

from sqlalchemy import and_, select

from val_scout.dao.build_schema import comps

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
