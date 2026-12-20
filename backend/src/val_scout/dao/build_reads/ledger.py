# The review ledger: per kept team-map, side, ability and cell, the rounds with a cast. `u` is the
# all-window units subquery.

from typing import TYPE_CHECKING

from sqlalchemy import Integer, and_, distinct, func, or_, select

from val_scout.core.abilities import CLASS_OF
from val_scout.core.aim import AIM_CELL, AIM_CLASSES
from val_scout.core.review import CELL
from val_scout.dao.build_reads.sources import casts, detail_team_round

if TYPE_CHECKING:
    from collections.abc import Sequence

    from sqlalchemy import Connection, CursorResult, Row, Subquery


# (game, team, side, ability, cell x, cell y, rounds) for casts of the live round, ultimates and
# unclassed abilities left out
def spot_rounds(conn: Connection, u: Subquery) -> Sequence[Row]:
    c, tr = casts.c, detail_team_round.c
    cx = func.floor(c.x / CELL).cast(Integer)
    cy = func.floor(c.y / CELL).cast(Integer)
    query = (
        select(c.game_id, c.team_id, c.side, c.ability, cx, cy, func.count(distinct(c.round)))
        .join_from(casts, u, and_(c.game_id == u.c.game_id, c.team_id == u.c.team_id))
        .join(
            detail_team_round,
            and_(tr.game_id == c.game_id, tr.round == c.round, tr.team_id == c.team_id),
        )
        .where(
            c.t >= 0,
            c.x.is_not(None),
            c.y.is_not(None),
            c.ability.in_(sorted(CLASS_OF)),
            or_(c.slot.is_(None), c.slot != "ULTIMATE"),
        )
        .group_by(c.game_id, c.team_id, c.side, c.ability, cx, cy)
        .order_by(c.game_id, c.team_id, c.side, c.ability, cx, cy)
    )
    return conn.execute(query).all()


# the rounds of every kept team-map and side
def side_rounds(conn: Connection, u: Subquery) -> Sequence[Row]:
    tr = detail_team_round.c
    query = (
        select(tr.game_id, tr.team_id, tr.side, func.count())
        .join_from(detail_team_round, u, and_(tr.game_id == u.c.game_id, tr.team_id == u.c.team_id))
        .group_by(tr.game_id, tr.team_id, tr.side)
        .order_by(tr.game_id, tr.team_id, tr.side)
    )
    return conn.execute(query).all()


# (game, round, team, buy) of every kept team-map round with a buy kind
def round_buys(conn: Connection, u: Subquery) -> Sequence[Row]:
    tr = detail_team_round.c
    query = (
        select(tr.game_id, tr.round, tr.team_id, tr.buy)
        .join_from(detail_team_round, u, and_(tr.game_id == u.c.game_id, tr.team_id == u.c.team_id))
        .where(tr.buy.is_not(None))
        .order_by(tr.game_id, tr.round, tr.team_id)
    )
    return conn.execute(query).all()


# (game, team, series, map, event, start) of every kept team-map
def games(conn: Connection, u: Subquery) -> Sequence[Row]:
    query = select(
        u.c.game_id, u.c.team_id, u.c.series_id, u.c.map, u.c.event, u.c.started_at
    ).order_by(u.c.started_at, u.c.game_id, u.c.team_id)
    return conn.execute(query).all()


# (team, game, ability, player, cell x, cell y, view x, y, z) of aimed casts of the live round,
# ultimates left out
def aim_casts(conn: Connection, u: Subquery) -> CursorResult:
    c = casts.c
    cx = func.floor(c.x / AIM_CELL).cast(Integer)
    cy = func.floor(c.y / AIM_CELL).cast(Integer)
    query = (
        select(c.team_id, c.game_id, c.ability, c.player_id, cx, cy, c.vx, c.vy, c.vz)
        .join_from(casts, u, and_(c.game_id == u.c.game_id, c.team_id == u.c.team_id))
        .where(
            c.t >= 0,
            c.x.is_not(None),
            c.y.is_not(None),
            c.vx.is_not(None),
            c.player_id.is_not(None),
            c.ability.in_(sorted(a for a, k in CLASS_OF.items() if k in AIM_CLASSES)),
            or_(c.slot.is_(None), c.slot != "ULTIMATE"),
        )
        .order_by(c.game_id, c.team_id, c.round, c.t, c.player_id, c.ability, c.x, c.y)
    )
    return conn.execute(query)
