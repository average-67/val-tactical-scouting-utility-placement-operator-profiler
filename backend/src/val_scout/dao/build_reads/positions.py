# Positions of the kept maps placed on the catalog minimap in SQL, and the reads over them. `k` is
# the kept table, `u` its all-window units.

from typing import TYPE_CHECKING

from sqlalchemy import (
    String,
    and_,
    case,
    cast,
    func,
    select,
)

from val_scout.core.rules import ROUND_SECONDS, SIDES, SPAWN_T
from val_scout.dao.build_reads.minimap_sql import cell, frame_table, inside
from val_scout.dao.build_schema import (
    abilities,
    attacker_positions,
    casts,
    kills,
    loadouts,
    plants,
    sniper_positions,
    team_round,
)

if TYPE_CHECKING:
    from collections.abc import Collection, Sequence

    from sqlalchemy import (
        ColumnElement,
        Connection,
        CursorResult,
        FromClause,
        Row,
        Select,
        Subquery,
        Table,
    )

    from val_scout.schemas.enums import Weapon


# The share of off-image positions: see `services/maps.py` `require_inside`.
# `query` is the position table joined to the frames.
def off_image(
    conn: Connection, query: Select, x: ColumnElement[float], y: ColumnElement[float], f: FromClause
) -> CursorResult:
    off = func.sum(case((inside(x, y, f), 0), else_=1))
    found = (
        query.with_only_columns(f.c.map, func.count(), off).where(x.is_not(None)).group_by(f.c.map)
    )
    return conn.execute(found)


# the buy-phase casts' median position per side
def spawns(conn: Connection, u: Subquery, map_name: str) -> CursorResult:
    a = abilities.c
    spawn = (
        select(a.side, func.median(a.x), func.median(a.y), func.count())
        .join_from(abilities, u, and_(a.game_id == u.c.game_id, a.team_id == u.c.team_id))
        .where(u.c.map == map_name, a.t > SPAWN_T, a.t < 0, a.x.is_not(None))
        .group_by(a.side)
    )
    return conn.execute(spawn)


def plant_points(conn: Connection, u: Subquery, map_name: str) -> Sequence[Row]:
    p = plants.c
    query = (
        select(p.x, p.y)
        .join_from(plants, u, and_(p.game_id == u.c.game_id, p.team_id == u.c.team_id))
        .where(u.c.map == map_name, p.x.is_not(None))
        .order_by(p.game_id, p.round, p.t, p.x, p.y)
    )
    return conn.execute(query).all()


def _cast_joined(k: Table, f: FromClause) -> Select:
    c = casts.c
    return (
        select(k.c.map)
        .join_from(casts, k, and_(c.game_id == k.c.game_id, c.team_id == k.c.team_id))
        .join(f, f.c.map == k.c.map)
    )


def cast_off_image(conn: Connection, k: Table) -> CursorResult:
    c, f = casts.c, frame_table()
    return off_image(conn, _cast_joined(k, f), c.x, c.y, f)


def cast_cells(conn: Connection, k: Table, map_name: str, windows: Collection[str]) -> CursorResult:
    c, f = casts.c, frame_table()
    at = cell(c.x, c.y, f).label("cell")
    n = func.count().label("n")
    query = (
        _cast_joined(k, f)
        .with_only_columns(k.c.team_id, k.c.window, k.c.map, at, c.side, c.ability, n)
        .where(
            c.x.is_not(None),
            c.side.in_(SIDES),
            c.ability.is_not(None),
            inside(c.x, c.y, f),  # a stray position off the image has no cell
            k.c.map == map_name,
            k.c.window.in_(windows),
        )
        .group_by(k.c.team_id, k.c.window, k.c.map, at, c.side, c.ability)
    )
    return conn.execute(query)


# one map's casts of every window, then its agent rounds, then its team rounds
def map_casts(conn: Connection, k: Table, map_name: str, windows: Collection[str]) -> CursorResult:
    c, tr = casts.c, team_round.c
    cols = (
        c.game_id,
        c.round,
        c.t,
        c.player_id,
        c.side,
        c.ability,
        c.x,
        c.y,
        c.agent,
        c.slot,
        c.vx,
        c.vy,
        c.vz,
    )
    query = (
        select(k.c.window, k.c.team_id, *cols, tr.game_id.is_not(None))
        .join_from(casts, k, and_(c.game_id == k.c.game_id, c.team_id == k.c.team_id))
        .outerjoin(
            team_round,
            and_(
                tr.game_id == c.game_id,
                tr.round == c.round,
                tr.team_id == c.team_id,
            ),
        )
        .where(k.c.map == map_name, k.c.window.in_(windows))
        .order_by(k.c.window, c.game_id, c.round, c.t, c.player_id, c.ability, c.x, c.y)
    )
    return conn.execute(query)


def map_agent_rounds(
    conn: Connection, k: Table, map_name: str, windows: Collection[str]
) -> CursorResult:
    lo = loadouts.c
    query = (
        select(k.c.window, lo.agent, lo.game_id, lo.round, lo.team_id, lo.side)
        .distinct()
        .join_from(loadouts, k, and_(lo.game_id == k.c.game_id, lo.team_id == k.c.team_id))
        .where(k.c.map == map_name, k.c.window.in_(windows), lo.agent.is_not(None))
    )
    return conn.execute(query)


def map_team_rounds(
    conn: Connection, k: Table, map_name: str, windows: Collection[str]
) -> CursorResult:
    tr = team_round.c
    query = (
        select(k.c.window, k.c.team_id, func.count())
        .join_from(team_round, k, and_(tr.game_id == k.c.game_id, tr.team_id == k.c.team_id))
        .where(k.c.map == map_name, k.c.window.in_(windows))
        .group_by(k.c.window, k.c.team_id)
    )
    return conn.execute(query)


def _positions(k: Table, weapon: Weapon, *cols: object) -> Select:
    sp, tr = sniper_positions.c, team_round.c
    return (
        select(k.c.team_id, k.c.window, k.c.map, *cols)
        .join_from(sniper_positions, k, and_(sp.game_id == k.c.game_id, sp.team_id == k.c.team_id))
        .join(
            team_round,
            and_(tr.game_id == sp.game_id, tr.round == sp.round, tr.team_id == sp.team_id),
        )
        .where(sp.weapon == weapon, sp.t <= ROUND_SECONDS)
    )


def holder_off_image(conn: Connection, k: Table, weapon: Weapon) -> CursorResult:
    sp, f = sniper_positions.c, frame_table()
    joined = _positions(k, weapon, k.c.map).join(f, f.c.map == k.c.map)
    return off_image(conn, joined, sp.x, sp.y, f)


# a weapon holder's cells (team, window, map, cell, side, count)
def holder_cells(
    conn: Connection, k: Table, weapon: Weapon, map_name: str, windows: Collection[str]
) -> CursorResult:
    sp, tr, f = sniper_positions.c, team_round.c, frame_table()
    at = cell(sp.x, sp.y, f).label("cell")
    n = func.count().label("n")
    query = (
        _positions(k, weapon, at, tr.side, n)
        .join(f, f.c.map == k.c.map)
        .where(
            sp.x.is_not(None),
            tr.side.in_(SIDES),
            inside(sp.x, sp.y, f),
            k.c.map == map_name,
            k.c.window.in_(windows),
        )
        .group_by(k.c.team_id, k.c.window, k.c.map, at, tr.side)
    )
    return conn.execute(query)


# a weapon's kills as lines from the killer's cell to the victim's (team, window, map, from, to,
# side, kills, rounds): the killer's team and side
def kill_lines(
    conn: Connection, k: Table, weapon: Weapon, map_name: str, windows: Collection[str]
) -> CursorResult:
    kl, tr, f = kills.c, team_round.c, frame_table()
    start, end = cell(kl.kx, kl.ky, f).label("start"), cell(kl.vx, kl.vy, f).label("end")
    n = func.count().label("n")
    rounds = func.count(func.distinct(kl.game_id + ":" + cast(kl.round, String))).label("rounds")
    query = (
        select(k.c.team_id, k.c.window, k.c.map, start, end, tr.side, n, rounds)
        .join_from(kills, k, and_(kl.game_id == k.c.game_id, kl.killer_team == k.c.team_id))
        .join(
            team_round,
            and_(tr.game_id == kl.game_id, tr.round == kl.round, tr.team_id == kl.killer_team),
        )
        .join(f, f.c.map == k.c.map)
        .where(
            kl.weapon == weapon,
            kl.t >= 0,
            kl.t <= ROUND_SECONDS,
            kl.kx.is_not(None),
            kl.vx.is_not(None),
            tr.side.in_(SIDES),
            inside(kl.kx, kl.ky, f),
            inside(kl.vx, kl.vy, f),
            k.c.map == map_name,
            k.c.window.in_(windows),
        )
        .group_by(k.c.team_id, k.c.window, k.c.map, start, end, tr.side)
    )
    return conn.execute(query)


# defender positions of a weapon holder on one map, read whole
def defender_positions(conn: Connection, k: Table, weapon: Weapon, map_name: str) -> Sequence[Row]:
    sp = sniper_positions.c
    query = _positions(k, weapon, sp.game_id, sp.round, sp.t, sp.x, sp.y).where(
        team_round.c.side == "defender", sp.t >= 0, sp.x.is_not(None), k.c.map == map_name
    )
    return conn.execute(query).all()


# One map's alive attackers by minimap cell at each window end: (game, team, round, end, t, cell,
# players). Only a sample taken before the team's plant counts, so the plant is never in view.
def attacker_cells(conn: Connection, u: Subquery, map_name: str) -> Sequence[Row]:
    ap, p, f = attacker_positions.c, plants.c, frame_table()
    at = cell(ap.x, ap.y, f).label("cell")
    query = (
        select(ap.game_id, ap.team_id, ap.round, ap.window_end, ap.t, at, func.count())
        .join_from(
            attacker_positions, u, and_(ap.game_id == u.c.game_id, ap.team_id == u.c.team_id)
        )
        .join(f, f.c.map == u.c.map)
        .join(plants, and_(p.game_id == ap.game_id, p.round == ap.round, p.team_id == ap.team_id))
        .where(u.c.map == map_name, inside(ap.x, ap.y, f), ap.alive.is_not(False), ap.t < p.t)
        .group_by(ap.game_id, ap.team_id, ap.round, ap.window_end, ap.t, at)
        .order_by(ap.game_id, ap.team_id, ap.round, ap.window_end, ap.t, at)
    )
    return conn.execute(query).all()


# One map's attacker casts of the live round before `until` seconds and before the team's plant:
# (game, team, round, t, cell). A cast is where the caster stood.
def attacker_casts(conn: Connection, u: Subquery, map_name: str, until: int) -> Sequence[Row]:
    c, p, f = casts.c, plants.c, frame_table()
    at = cell(c.x, c.y, f).label("cell")
    query = (
        select(c.game_id, c.team_id, c.round, c.t, at)
        .join_from(casts, u, and_(c.game_id == u.c.game_id, c.team_id == u.c.team_id))
        .join(f, f.c.map == u.c.map)
        .join(plants, and_(p.game_id == c.game_id, p.round == c.round, p.team_id == c.team_id))
        .where(
            u.c.map == map_name,
            inside(c.x, c.y, f),
            c.side == "attacker",
            c.t >= 0,
            c.t < until,
            c.t < p.t,
        )
        .order_by(c.game_id, c.team_id, c.round, c.t, at)
    )
    return conn.execute(query).all()


# One map's plants: (game, team, round, t, cell), earliest first within a round.
def plant_cells(conn: Connection, u: Subquery, map_name: str) -> Sequence[Row]:
    p, f = plants.c, frame_table()
    query = (
        select(p.game_id, p.team_id, p.round, p.t, cell(p.x, p.y, f))
        .join_from(plants, u, and_(p.game_id == u.c.game_id, p.team_id == u.c.team_id))
        .join(f, f.c.map == u.c.map)
        .where(u.c.map == map_name, inside(p.x, p.y, f), p.t.is_not(None))
        .order_by(p.game_id, p.team_id, p.round, p.t)
    )
    return conn.execute(query).all()


# the kept games of one map by team and window
def window_games(conn: Connection, k: Table, map_name: str) -> Sequence[Row]:
    query = select(k.c.team_id, k.c.window, k.c.game_id).where(k.c.map == map_name)
    return conn.execute(query.order_by(k.c.team_id, k.c.window, k.c.game_id)).all()
