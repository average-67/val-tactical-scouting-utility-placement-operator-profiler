# `k` is the kept table, `u` its all-window units.

from typing import TYPE_CHECKING

from sqlalchemy import and_, func, select

from val_scout.dao.build_reads.joins import in_game
from val_scout.dao.build_reads.sources import detail_games, game_team, games, rosters, series_team

if TYPE_CHECKING:
    from collections.abc import Sequence

    from sqlalchemy import Connection, CursorResult, Row, Subquery, Table


def kept_rows(conn: Connection, k: Table) -> CursorResult:
    return conn.execute(select(k.c.team_id, k.c.game_id, k.c.map, k.c.window, k.c.label, k.c.kind))


def team_games(conn: Connection, u: Subquery) -> CursorResult:
    gt = game_team.c
    query = select(gt.team_id, gt.game_id, gt.series_id, gt.team_name, gt.started_at, gt.won)
    query = query.join_from(game_team, u, in_game(gt, u))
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
        rosters, u, in_game(r, u)
    )
    return conn.execute(query)


# one row per player of a dated map; the agent is null when the data has none
def dated_rosters(conn: Connection, u: Subquery) -> Sequence[Row]:
    r, gt = rosters.c, game_team.c
    query = (
        select(
            gt.game_id,
            gt.team_id,
            gt.series_id,
            gt.game_number,
            gt.map,
            gt.started_at,
            gt.won,
            r.player_id,
            func.nullif(r.character_name, "UNKNOWN").label("agent"),
        )
        .distinct()
        .join_from(rosters, u, in_game(r, u))
        .join(game_team, and_(gt.game_id == r.game_id, gt.team_id == r.team_id))
        .where(gt.started_at.is_not(None))
        .order_by(gt.started_at, gt.game_number, gt.game_id, gt.team_id, r.player_id)
    )
    return conn.execute(query).all()


def latest_event(conn: Connection) -> str | None:
    g = games.c
    query = select(g.event).order_by(g.started_at.desc().nulls_last(), g.game_id.desc()).limit(1)
    return conn.execute(query).scalar_one_or_none()


def game_patches(conn: Connection) -> CursorResult:
    return conn.execute(select(game_team.c.game_id, game_team.c.patch))


def detail_game_ids(conn: Connection) -> CursorResult:
    return conn.execute(select(detail_games.c.game_id))


def team_events(conn: Connection) -> CursorResult:
    gt = game_team.c
    return conn.execute(select(gt.team_id, gt.team_name, gt.opp_id, gt.event, gt.source).distinct())
