# The repeat tests' reads of the kept units `u` (the all-window units subquery).

from typing import TYPE_CHECKING

from sqlalchemy import Integer, and_, case, cast, distinct, exists, func, select

from val_scout.core.rules import ROUND_SECONDS
from val_scout.dao.build_schema import casts, comps, kills, loadouts, team_round

if TYPE_CHECKING:
    from collections.abc import Sequence

    from sqlalchemy import ColumnElement, Connection, Row, Subquery

    from val_scout.schemas.enums import Weapon


def unit_comps(conn: Connection, u: Subquery) -> Sequence[Row]:
    c = comps.c
    query = (
        select(u.c.team_id, u.c.game_id, u.c.map, c.comp)
        .join_from(comps, u, and_(c.game_id == u.c.game_id, c.team_id == u.c.team_id))
        .order_by(u.c.team_id, u.c.game_id)
    )
    return conn.execute(query).all()


def unit_games(conn: Connection, u: Subquery) -> Sequence[Row]:
    return conn.execute(select(u.c.team_id, u.c.game_id, u.c.started_at, u.c.map)).all()


def game_series(conn: Connection, u: Subquery) -> Sequence[Row]:
    return conn.execute(select(u.c.game_id, u.c.series_id)).all()


# one row per player and kept map: who played which agent, with the map's series, event and start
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
        .join_from(loadouts, u, and_(lo.game_id == u.c.game_id, lo.team_id == u.c.team_id))
        .where(lo.agent.is_not(None))
        .order_by(u.c.started_at, u.c.game_id, u.c.team_id, lo.player_id)
    )
    return conn.execute(query).all()


# every kept team-game with its series, event and start: what the by-event tests cut on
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


# per player, event and agent: first start, player-rounds, those he died in, those the team won
def player_events(conn: Connection, u: Subquery) -> Sequence[Row]:
    lo, kl, tr = loadouts.c, kills.c, team_round.c
    died = exists().where(
        kl.game_id == lo.game_id, kl.round == lo.round, kl.victim_id == lo.player_id
    )
    keys = (lo.player_id, u.c.event, lo.agent)
    query = (
        select(*keys, func.min(u.c.started_at), func.count(), _count(died), _count(tr.won))
        .join_from(loadouts, u, and_(lo.game_id == u.c.game_id, lo.team_id == u.c.team_id))
        .join(
            team_round,
            and_(tr.game_id == lo.game_id, tr.round == lo.round, tr.team_id == lo.team_id),
        )
        .where(lo.agent.is_not(None))
        .group_by(*keys)
        .order_by(*keys)
    )
    return conn.execute(query).all()


# per kept team-game and side: the team's rounds and those it held the weapon in
def hold_games(conn: Connection, u: Subquery, weapon: Weapon) -> Sequence[Row]:
    tr, lo = team_round.c, loadouts.c
    held = exists().where(
        lo.game_id == tr.game_id,
        lo.round == tr.round,
        lo.team_id == tr.team_id,
        lo.sniper == weapon,
    )
    keys = (tr.game_id, tr.team_id, tr.side)
    query = (
        select(*keys, func.count(), _count(held))
        .join_from(team_round, u, and_(tr.game_id == u.c.game_id, tr.team_id == u.c.team_id))
        .group_by(*keys)
        .order_by(*keys)
    )
    return conn.execute(query).all()


# per kept team-game and agent: the rounds a player on the agent held the weapon
def holder_agent_games(conn: Connection, u: Subquery, weapon: Weapon) -> Sequence[Row]:
    lo, tr = loadouts.c, team_round.c
    keys = (lo.game_id, lo.team_id, lo.agent)
    query = (
        select(*keys, func.count())
        .join_from(loadouts, u, and_(lo.game_id == u.c.game_id, lo.team_id == u.c.team_id))
        .join(
            team_round,
            and_(tr.game_id == lo.game_id, tr.round == lo.round, tr.team_id == lo.team_id),
        )
        .where(lo.sniper == weapon, lo.agent.is_not(None))
        .group_by(*keys)
        .order_by(*keys)
    )
    return conn.execute(query).all()


# per kept team-game and buy kind: the rounds the team won and played
def buy_games(conn: Connection, u: Subquery) -> Sequence[Row]:
    tr = team_round.c
    keys = (tr.game_id, tr.team_id, tr.buy)
    query = (
        select(*keys, _count(tr.won), func.count())
        .join_from(team_round, u, and_(tr.game_id == u.c.game_id, tr.team_id == u.c.team_id))
        .where(tr.buy.is_not(None))
        .group_by(*keys)
        .order_by(*keys)
    )
    return conn.execute(query).all()


# per kept team-game and side: casts after the buy phase, and those in its first `within` seconds
def early_casts(conn: Connection, u: Subquery, within: float) -> Sequence[Row]:
    c = casts.c
    keys = (c.game_id, c.team_id, c.side)
    query = (
        select(*keys, _count(c.t < within), func.count())
        .join_from(casts, u, and_(c.game_id == u.c.game_id, c.team_id == u.c.team_id))
        .where(c.t.between(0, ROUND_SECONDS), c.ability.is_not(None))
        .group_by(*keys)
        .order_by(*keys)
    )
    return conn.execute(query).all()


# per kept team-game and side: rounds with a cast in the first `within` seconds after the buy
# phase, and the rounds with a cast
def first_casts(conn: Connection, u: Subquery, within: float) -> Sequence[Row]:
    c = casts.c
    keys = (c.game_id, c.team_id, c.side)
    query = (
        select(
            *keys,
            func.count(distinct(case((c.t < within, c.round)))),
            func.count(distinct(c.round)),
        )
        .join_from(casts, u, and_(c.game_id == u.c.game_id, c.team_id == u.c.team_id))
        .where(c.t.between(0, ROUND_SECONDS), c.ability.is_not(None))
        .group_by(*keys)
        .order_by(*keys)
    )
    return conn.execute(query).all()


# per kept team-game, player and agent: rounds he played and those he held the weapon
def agent_rounds(conn: Connection, u: Subquery, weapon: Weapon) -> Sequence[Row]:
    lo = loadouts.c
    keys = (lo.game_id, lo.team_id, lo.player_id, lo.agent)
    query = (
        select(*keys, func.count(), _count(lo.sniper == weapon))
        .join_from(loadouts, u, and_(lo.game_id == u.c.game_id, lo.team_id == u.c.team_id))
        .where(lo.agent.is_not(None))
        .group_by(*keys)
        .order_by(*keys)
    )
    return conn.execute(query).all()
