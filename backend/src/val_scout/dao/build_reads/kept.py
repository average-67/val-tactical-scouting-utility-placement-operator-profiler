# The export's reads of the kept tables; `k` is the kept table, `u` its all-window units.

from typing import TYPE_CHECKING

from sqlalchemy import and_, select

from val_scout.core.windows import ALL
from val_scout.dao.build_schema import game_team, games, loadouts, rosters, series_team

if TYPE_CHECKING:
    from sqlalchemy import Connection, CursorResult, Subquery, Table


def kept_rows(conn: Connection, k: Table) -> CursorResult:
    return conn.execute(select(k.c.team_id, k.c.game_id, k.c.map, k.c.window, k.c.label, k.c.kind))


def membership(conn: Connection, w: Table, k: Table) -> CursorResult:
    all_units = (
        select(k.c.team_id, k.c.game_id, k.c.map).where(k.c.window == ALL).distinct().subquery()
    )
    query = select(w.c.team_id, w.c.game_id, w.c.map, w.c.window, w.c.kind).join(
        all_units,
        and_(
            w.c.team_id == all_units.c.team_id,
            w.c.game_id == all_units.c.game_id,
            w.c.map == all_units.c.map,
        ),
    )
    return conn.execute(query)


def team_games(conn: Connection, u: Subquery) -> CursorResult:
    gt = game_team.c
    query = select(gt.team_id, gt.game_id, gt.series_id, gt.team_name, gt.started_at, gt.won)
    query = query.join_from(
        game_team, u, and_(gt.game_id == u.c.game_id, gt.team_id == u.c.team_id)
    )
    return conn.execute(query)


def team_series(conn: Connection, u: Subquery) -> CursorResult:
    st = series_team.c
    pairs = select(u.c.series_id, u.c.team_id).distinct().subquery()
    query = select(st.team_id, st.started_at, st.series_id, st.won, st.event).join_from(
        series_team, pairs, and_(st.series_id == pairs.c.series_id, st.team_id == pairs.c.team_id)
    )
    return conn.execute(query)


def team_rosters(conn: Connection, u: Subquery) -> CursorResult:
    r = rosters.c
    query = select(r.team_id, r.game_id, u.c.map, r.player_id, r.character_name).join_from(
        rosters, u, and_(r.game_id == u.c.game_id, r.team_id == u.c.team_id)
    )
    return conn.execute(query)


def kept_players(conn: Connection, k: Table) -> CursorResult:
    lo = loadouts.c
    query = (
        select(k.c.team_id, k.c.game_id, k.c.map, k.c.window, lo.player_id)
        .distinct()
        .join_from(loadouts, k, and_(lo.game_id == k.c.game_id, lo.team_id == k.c.team_id))
    )
    return conn.execute(query)


def latest_event(conn: Connection) -> str | None:
    g = games.c
    query = select(g.event).order_by(g.started_at.desc().nulls_last(), g.game_id.desc()).limit(1)
    return conn.execute(query).scalar_one_or_none()


def game_patches(conn: Connection) -> CursorResult:
    return conn.execute(select(game_team.c.game_id, game_team.c.patch))
