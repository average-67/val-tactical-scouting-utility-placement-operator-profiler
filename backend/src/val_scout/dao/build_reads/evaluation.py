from typing import TYPE_CHECKING

from sqlalchemy import Integer, cast, exists, func, select

from val_scout.core.rules import ROUND_SECONDS
from val_scout.dao.build_reads.joins import holding, in_game, in_round
from val_scout.dao.build_reads.sources import casts, comps, detail_team_round, kills, loadouts

if TYPE_CHECKING:
    from collections.abc import Sequence

    from sqlalchemy import ColumnElement, Connection, Row, Subquery

    from val_scout.schemas.enums import Weapon


def unit_comps(conn: Connection, u: Subquery) -> Sequence[Row]:
    c = comps.c
    query = (
        select(u.c.team_id, u.c.game_id, u.c.map, c.comp)
        .join_from(comps, u, in_game(c, u))
        .order_by(u.c.team_id, u.c.game_id)
    )
    return conn.execute(query).all()


def unit_games(conn: Connection, u: Subquery) -> Sequence[Row]:
    return conn.execute(select(u.c.team_id, u.c.game_id, u.c.started_at, u.c.map)).all()


def game_series(conn: Connection, u: Subquery) -> Sequence[Row]:
    return conn.execute(select(u.c.game_id, u.c.series_id)).all()


def player_maps(conn: Connection, u: Subquery) -> Sequence[Row]:
    lo = loadouts.c
    query = (
        select(
            u.c.game_id,
            u.c.team_id,
            u.c.series_id,
            u.c.event,
            u.c.map,
            u.c.started_at,
            lo.player_id,
            lo.agent,
        )
        .distinct()
        .join_from(loadouts, u, in_game(lo, u))
        .where(lo.agent.is_not(None))
        .order_by(u.c.started_at, u.c.game_id, u.c.team_id, lo.player_id)
    )
    return conn.execute(query).all()


def team_games(conn: Connection, u: Subquery) -> Sequence[Row]:
    return conn.execute(
        select(u.c.game_id, u.c.team_id, u.c.series_id, u.c.event, u.c.started_at).order_by(
            u.c.started_at, u.c.game_id, u.c.team_id
        )
    ).all()


def unit_results(conn: Connection, u: Subquery) -> Sequence[Row]:
    return conn.execute(
        select(u.c.team_id, u.c.series_id, u.c.started_at, u.c.map, u.c.won).order_by(
            u.c.started_at, u.c.game_id, u.c.team_id
        )
    ).all()


def _count(cond: ColumnElement[bool]) -> ColumnElement[int]:
    return func.sum(cast(cond, Integer))


# per player, event, agent, game: (start, player-rounds, died, team won)
def player_events(conn: Connection, u: Subquery) -> Sequence[Row]:
    lo, kl, tr = loadouts.c, kills.c, detail_team_round.c
    died = exists().where(
        kl.game_id == lo.game_id, kl.round == lo.round, kl.victim_id == lo.player_id
    )
    keys = (lo.player_id, u.c.event, lo.agent, u.c.game_id)
    query = (
        select(*keys, func.min(u.c.started_at), func.count(), _count(died), _count(tr.won))
        .join_from(loadouts, u, in_game(lo, u))
        .join(
            detail_team_round,
            in_round(lo),
        )
        .where(lo.agent.is_not(None))
        .group_by(*keys)
        .order_by(*keys)
    )
    return conn.execute(query).all()


def hold_games(conn: Connection, u: Subquery, weapon: Weapon) -> Sequence[Row]:
    tr = detail_team_round.c
    held = holding(weapon)
    keys = (tr.game_id, tr.team_id, tr.side)
    query = (
        select(*keys, func.count(), _count(held))
        .join_from(detail_team_round, u, in_game(tr, u))
        .group_by(*keys)
        .order_by(*keys)
    )
    return conn.execute(query).all()


def holder_agent_games(conn: Connection, u: Subquery, weapon: Weapon) -> Sequence[Row]:
    lo = loadouts.c
    keys = (lo.game_id, lo.team_id, lo.agent)
    query = (
        select(*keys, func.count())
        .join_from(loadouts, u, in_game(lo, u))
        .join(
            detail_team_round,
            in_round(lo),
        )
        .where(lo.sniper == weapon, lo.agent.is_not(None))
        .group_by(*keys)
        .order_by(*keys)
    )
    return conn.execute(query).all()


def buy_games(conn: Connection, u: Subquery) -> Sequence[Row]:
    tr = detail_team_round.c
    keys = (tr.game_id, tr.team_id, tr.buy)
    query = (
        select(*keys, _count(tr.won), func.count())
        .join_from(detail_team_round, u, in_game(tr, u))
        .where(tr.buy.is_not(None))
        .group_by(*keys)
        .order_by(*keys)
    )
    return conn.execute(query).all()


def early_casts(conn: Connection, u: Subquery, within: float) -> Sequence[Row]:
    c = casts.c
    keys = (c.game_id, c.team_id, c.side)
    query = (
        select(*keys, _count(c.t < within), func.count())
        .join_from(casts, u, in_game(c, u))
        .where(c.t.between(0, ROUND_SECONDS), c.ability.is_not(None))
        .group_by(*keys)
        .order_by(*keys)
    )
    return conn.execute(query).all()


def agent_rounds(conn: Connection, u: Subquery, weapon: Weapon) -> Sequence[Row]:
    lo = loadouts.c
    keys = (lo.game_id, lo.team_id, lo.player_id, lo.agent)
    query = (
        select(*keys, func.count(), _count(lo.sniper == weapon))
        .join_from(loadouts, u, in_game(lo, u))
        .join(detail_team_round, in_round(lo))
        .where(lo.agent.is_not(None))
        .group_by(*keys)
        .order_by(*keys)
    )
    return conn.execute(query).all()
