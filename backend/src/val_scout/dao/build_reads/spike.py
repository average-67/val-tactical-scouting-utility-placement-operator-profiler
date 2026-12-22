# Round-level reads for the spike on the kept maps: how many rounds each side played and where,
# when and by whom the spike went down. `k` is the kept table; the service folds the rows.

from typing import TYPE_CHECKING

from sqlalchemy import and_, func, select

from val_scout.core.rules import SIDES
from val_scout.dao.build_reads.minimap_sql import cell, frame_table, inside
from val_scout.dao.build_reads.sources import detail_team_round, plants, rosters

if TYPE_CHECKING:
    from sqlalchemy import Connection, CursorResult, Table


# (team, window, map, side, rounds) of the rounds with detail
def side_rounds(conn: Connection, k: Table) -> CursorResult:
    tr = detail_team_round.c
    keys = (k.c.team_id, k.c.window, k.c.map, tr.side)
    return conn.execute(
        select(*keys, func.count())
        .join_from(detail_team_round, k, and_(tr.game_id == k.c.game_id, tr.team_id == k.c.team_id))
        .where(tr.side.in_(SIDES))
        .group_by(*keys)
    )


# (team, window, map, side, cell, second, planter, planter's agent, won, plants): each spike planted
# in a team's rounds, by it on attack and against it on defence; `won` is the team's
def spikes(conn: Connection, k: Table) -> CursorResult:
    p, tr, f = plants.c, detail_team_round.c, frame_table()
    at = cell(p.x, p.y, f)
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
        .join(f, f.c.map == k.c.map)
        .where(tr.side.in_(SIDES), inside(p.x, p.y, f))
        .group_by(*keys, agent, won)
    )
