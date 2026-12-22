from typing import TYPE_CHECKING

from sqlalchemy import and_, exists, func, select

from val_scout.dao.build_reads.sources import detail_team_round, kills, loadouts

if TYPE_CHECKING:
    from sqlalchemy import ColumnElement, FromClause, Subquery
    from sqlalchemy.sql.base import ReadOnlyColumnCollection

    from val_scout.schemas.enums import Weapon

    type Columns = ReadOnlyColumnCollection


# `row` belongs to the team's round; `team` names the row's team column when it is not `team_id`
def in_round(row: Columns, team: ColumnElement | None = None) -> ColumnElement[bool]:
    tr = detail_team_round.c
    own = row.team_id if team is None else team
    return and_(tr.game_id == row.game_id, tr.round == row.round, tr.team_id == own)


# `row` belongs to a team's game in `k`, the kept (team, window, map, game) rows
def in_game(row: Columns, k: FromClause, team: ColumnElement | None = None) -> ColumnElement[bool]:
    own = row.team_id if team is None else team
    return and_(row.game_id == k.c.game_id, own == k.c.team_id)


def holding(weapon: Weapon) -> ColumnElement[bool]:
    return exists().where(in_round(loadouts.c), loadouts.c.sniper == weapon)


# one row per round: its first kill of an enemy after the buy phase, equal times by player id.
# `services.fights.opens` is the same rule for kills already read
def first_kills() -> Subquery:
    k = kills.c
    order = func.row_number().over(
        partition_by=(k.game_id, k.round), order_by=(k.t, k.killer_id, k.victim_id)
    )
    ranked = (
        select(kills, order.label("at"))
        .where(k.t >= 0, k.killer_team != k.victim_team)
        .subquery("ranked_kills")
    )
    return select(ranked).where(ranked.c.at == 1).subquery("first_kills")
