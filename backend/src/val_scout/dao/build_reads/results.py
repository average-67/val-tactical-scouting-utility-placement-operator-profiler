from typing import TYPE_CHECKING

from sqlalchemy import select

from val_scout.dao.build_reads.sources import FIT_SOURCES, games
from val_scout.dao.build_reads.units import season_sql

if TYPE_CHECKING:
    from sqlalchemy import Connection, CursorResult


def map_results(conn: Connection) -> CursorResult:
    g = games.c
    return conn.execute(
        select(
            g.game_id,
            g.series_id,
            g.started_at,
            g.team1_id,
            g.team2_id,
            g.winner_team_id,
            season_sql(g.event, g.started_at),
            g.map,
            g.team1_score,
            g.team2_score,
            g.source.in_(FIT_SOURCES),
        )
        .where(
            g.session_valid == "True",
            g.winner_team_id.is_not(None),
            g.team1_id.is_not(None),
            g.team2_id.is_not(None),
            g.started_at.is_not(None),
        )
        .order_by(g.started_at, g.game_id)
    )
