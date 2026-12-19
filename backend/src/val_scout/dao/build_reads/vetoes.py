# Veto steps and the series they belong to; `k` is the kept table, `u` its all-window units.

from typing import TYPE_CHECKING

from sqlalchemy import and_, select

from val_scout.dao.build_reads.sources import game_team, series_team, vetoes
from val_scout.dao.build_reads.units import season_sql
from val_scout.schemas.enums import VetoAction

if TYPE_CHECKING:
    from collections.abc import Sequence

    from sqlalchemy import Connection, CursorResult, Row, Subquery, Table


# one row per kept team-window series, the newest first
def window_series(conn: Connection, k: Table) -> Sequence[Row]:
    st = series_team.c
    on = and_(st.series_id == k.c.series_id, st.team_id == k.c.team_id)
    query = (
        select(k.c.team_id, k.c.window, st.series_id)
        .distinct()
        .add_columns(st.started_at)
        .join_from(series_team, k, on)
        .order_by(k.c.team_id, k.c.window, st.started_at.desc(), st.series_id)
    )
    return conn.execute(query).all()


# every recorded step as (series, team, action, map), in veto order
def steps(conn: Connection) -> CursorResult:
    v = vetoes.c
    return conn.execute(
        select(v.series_id, v.team_id, v.action, v.map).order_by(v.series_id, v.seq)
    )


def ban_steps(conn: Connection) -> CursorResult:
    v = vetoes.c
    return conn.execute(
        select(v.series_id, v.team_id, v.map)
        .where(v.action == VetoAction.ban)
        .order_by(v.series_id, v.seq)
    )


def series_teams(conn: Connection, series_ids: Sequence[str]) -> Sequence[Row]:
    st = series_team.c
    return conn.execute(
        select(st.series_id, st.team_id, st.started_at, season_sql(st.event, st.started_at))
        .where(st.series_id.in_(series_ids))
        .order_by(st.series_id, st.team_id)
    ).all()


def kept_plays(conn: Connection, u: Subquery) -> CursorResult:
    st, gt = series_team.c, game_team.c
    kept = (
        select(gt.team_id, gt.series_id, st.started_at, gt.patch)
        .join_from(game_team, u, (gt.game_id == u.c.game_id) & (gt.team_id == u.c.team_id))
        .join(series_team, (st.series_id == gt.series_id) & (st.team_id == gt.team_id))
        .order_by(gt.team_id, st.started_at, gt.game_id)
    )
    return conn.execute(kept)


def event_series(conn: Connection, u: Subquery) -> CursorResult:
    st = series_team.c
    on = and_(st.series_id == u.c.series_id, st.team_id == u.c.team_id)
    query = (
        select(st.team_id, st.event, st.started_at, st.series_id)
        .distinct()
        .join_from(series_team, u, on)
        .order_by(st.team_id, st.event, st.started_at, st.series_id)
    )
    return conn.execute(query)
