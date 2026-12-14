# The repeat tests' reads of the kept units `u` (the all-window units subquery).

from typing import TYPE_CHECKING

from sqlalchemy import and_, func, select

from val_scout.dao.build_schema import comps, loadouts, team_round

if TYPE_CHECKING:
    from collections.abc import Sequence

    from sqlalchemy import Connection, Row, Subquery

    from val_scout.schemas.enums import Weapon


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


# Rounds a player held `weapon` per kept game and team, decided rounds only; with `sole`, only the
# rounds where the team had that one holder.
def held_by_player(conn: Connection, u: Subquery, weapon: Weapon, *, sole: bool) -> Sequence[Row]:
    lo, tr = loadouts.c, team_round.c
    on = and_(tr.game_id == lo.game_id, tr.round == lo.round, tr.team_id == lo.team_id)
    if sole:
        found = (
            select(lo.game_id, lo.round, lo.team_id, func.min(lo.player_id).label("player_id"))
            .join_from(loadouts, team_round, on)
            .where(lo.sniper == weapon, tr.decided)
            .group_by(lo.game_id, lo.round, lo.team_id)
            .having(func.count() == 1)
        )
    else:
        found = (
            select(lo.game_id, lo.round, lo.team_id, lo.player_id)
            .join_from(loadouts, team_round, on)
            .where(lo.sniper == weapon, tr.decided)
        )
    h = found.subquery()
    query = (
        select(h.c.game_id, h.c.team_id, h.c.player_id, func.count())
        .join_from(h, u, and_(h.c.game_id == u.c.game_id, h.c.team_id == u.c.team_id))
        .group_by(h.c.game_id, h.c.team_id, h.c.player_id)
        .order_by(h.c.game_id, h.c.team_id, h.c.player_id)
    )
    return conn.execute(query).all()
