from typing import TYPE_CHECKING

from sqlalchemy import and_, func, select

from val_scout.core.rules import HALF_ROUNDS, REGULATION_ROUNDS
from val_scout.core.windows import OPPONENT
from val_scout.dao.build_reads.sources import detail_team_round, loadouts

if TYPE_CHECKING:
    from sqlalchemy import CTE, Connection, CursorResult, Select, Table


def _rounds_in_order() -> CTE:
    tr = detail_team_round.c
    number = func.row_number().over(partition_by=(tr.game_id, tr.team_id), order_by=tr.round)
    return select(detail_team_round, number.label("number")).cte("rounds_in_order")


def _games_mixing_sides_in_a_half(rounds: CTE) -> Select:
    r = rounds.alias("halves").c
    return (
        select(r.game_id)
        .where(r.number <= REGULATION_ROUNDS)
        .group_by(r.game_id, r.team_id, r.number > HALF_ROUNDS)
        .having(func.min(r.side) != func.max(r.side))
    )


def round_credits(conn: Connection) -> CursorResult:
    rounds = _rounds_in_order()
    lo, r = loadouts.c, rounds.c
    keys = (r.game_id, r.team_id, r.side, r.number)
    same = and_(r.game_id == lo.game_id, r.team_id == lo.team_id, r.round == lo.round)
    query = (
        select(*keys, func.sum(lo.loadout), func.sum(lo.money))
        .join_from(loadouts, rounds, same)
        .where(r.number <= REGULATION_ROUNDS, lo.loadout.is_not(None), lo.money.is_not(None))
        .where(r.game_id.not_in(_games_mixing_sides_in_a_half(rounds)))
        .group_by(*keys)
    )
    return conn.execute(query)


def window_games(conn: Connection, k: Table) -> CursorResult:
    query = select(k.c.window, k.c.game_id, k.c.team_id, k.c.map, k.c.event)
    return conn.execute(query.where(k.c.kind != OPPONENT))
