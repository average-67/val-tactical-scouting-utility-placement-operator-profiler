from typing import TYPE_CHECKING

from sqlalchemy import and_, case, func, select

from val_scout.core.rules import SIDES
from val_scout.dao.build_reads.minimap_sql import cell, frame_table, inside
from val_scout.dao.build_reads.sources import detail_team_round, plants, rosters

if TYPE_CHECKING:
    from sqlalchemy import Connection, CursorResult, Table


# each row: team, window, map, side, rounds
def side_rounds(conn: Connection, k: Table) -> CursorResult:
    tr = detail_team_round.c
    keys = (k.c.team_id, k.c.window, k.c.map, tr.side)
    return conn.execute(
        select(*keys, func.count())
        .join_from(detail_team_round, k, and_(tr.game_id == k.c.game_id, tr.team_id == k.c.team_id))
        .where(tr.side.in_(SIDES))
        .group_by(*keys)
    )


# (team, window, map, side, cell, second, planter, planter's agent, won, plants): plants by the
# team on attack and against it on defence; `won` is the team's. A plant with no place on the
# image has a null cell, one with no time a null second: it is still a plant
def spikes(conn: Connection, k: Table) -> CursorResult:
    p, tr, f = plants.c, detail_team_round.c, frame_table()
    at = case((inside(p.x, p.y, f), cell(p.x, p.y, f)))
    keys = (k.c.team_id, k.c.window, k.c.map, tr.side, at, func.floor(p.t), p.player_id)
    agent, won = rosters.c.character_name, tr.won
    return conn.execute(
        select(*keys, agent, won, func.count())
        .join_from(plants, detail_team_round, and_(tr.game_id == p.game_id, tr.round == p.round))
        .join(k, and_(tr.game_id == k.c.game_id, tr.team_id == k.c.team_id))
        .join(
            rosters,
            and_(rosters.c.game_id == p.game_id, rosters.c.player_id == p.player_id),
            isouter=True,
        )
        .outerjoin(f, f.c.map == k.c.map)
        .where(tr.side.in_(SIDES))
        .group_by(*keys, agent, won)
    )
