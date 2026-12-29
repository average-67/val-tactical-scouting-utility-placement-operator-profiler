from typing import TYPE_CHECKING

from sqlalchemy import func, select

from val_scout.core.abilities import NOT_UTILITY, ULTIMATES
from val_scout.dao.build_reads.joins import in_round
from val_scout.dao.build_reads.sources import casts, detail_team_round, loadouts

if TYPE_CHECKING:
    from collections.abc import Sequence

    from sqlalchemy import Connection, Row


def player_casts(conn: Connection, team: str) -> Sequence[Row]:
    c = casts.c
    keys = (c.game_id, c.player_id, c.ability)
    query = (
        select(*keys, func.count())
        .join_from(casts, detail_team_round, in_round(c))
        .where(c.team_id == team, c.ability.not_in(sorted(NOT_UTILITY | ULTIMATES)))
        .group_by(*keys)
    )
    return conn.execute(query).all()


def player_rounds(conn: Connection, team: str) -> Sequence[Row]:
    lo = loadouts.c
    keys = (lo.game_id, lo.player_id, lo.unused)
    query = (
        select(*keys, func.count(), func.count().filter(lo.ult))
        .join_from(loadouts, detail_team_round, in_round(lo))
        .where(lo.team_id == team)
        .group_by(*keys)
    )
    return conn.execute(query).all()
