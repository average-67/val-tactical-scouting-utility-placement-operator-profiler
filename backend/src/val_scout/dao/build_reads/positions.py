# Positions of the kept maps placed on the catalog minimap in SQL, and the reads over them. `k` is
# the kept table, `u` its all-window units.

from typing import TYPE_CHECKING

from sqlalchemy import (
    String,
    and_,
    case,
    cast,
    distinct,
    func,
    select,
)

from val_scout.core.abilities import names_of
from val_scout.core.rules import (
    LURK_ALIVE,
    LURK_CM,
    LURK_WINDOWS,
    ROUND_SECONDS,
    SIDES,
    SPAWN_T,
    TIME_WINDOWS,
)
from val_scout.dao.build_reads.minimap_sql import cell, frame_table, inside
from val_scout.dao.build_reads.sources import (
    abilities,
    attacker_positions,
    casts,
    detail_team_round,
    loadouts,
    plants,
    sniper_positions,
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
    rounds = func.count(distinct(c.game_id + "/" + cast(c.round, String))).label("rounds")
    query = (
        _cast_joined(k, f)
        .with_only_columns(k.c.team_id, k.c.window, k.c.map, at, c.side, c.ability, n, rounds)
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


# per cell and side, the rounds with a cast of any ability (the same casts as `cast_cells`)
def cast_cells_any(
    conn: Connection, k: Table, map_name: str, windows: Collection[str]
) -> CursorResult:
    c, f = casts.c, frame_table()
    at = cell(c.x, c.y, f).label("cell")
    rounds = func.count(distinct(c.game_id + "/" + cast(c.round, String))).label("rounds")
    query = (
        _cast_joined(k, f)
        .with_only_columns(k.c.team_id, k.c.window, k.c.map, at, c.side, rounds)
        .where(
            c.x.is_not(None),
            c.side.in_(SIDES),
            c.ability.is_not(None),
            inside(c.x, c.y, f),
            k.c.map == map_name,
            k.c.window.in_(windows),
        )
        .group_by(k.c.team_id, k.c.window, k.c.map, at, c.side)
    )
    return conn.execute(query)


# per round, side, cell and ability, the casts of a team (setups only: no passive, not before the
# round clock): the rounds with several casts of a kind in one area are counted from these
def cast_rounds(
    conn: Connection, k: Table, map_name: str, windows: Collection[str]
) -> CursorResult:
    c, f = casts.c, frame_table()
    at = cell(c.x, c.y, f).label("cell")
    n = func.count().label("n")
    query = (
        _cast_joined(k, f)
        .with_only_columns(
            k.c.team_id, k.c.window, c.game_id, c.round, c.side, at, c.ability, c.slot, n
        )
        .where(
            c.x.is_not(None),
            c.side.in_(SIDES),
            c.ability.is_not(None),
            c.slot != "PASSIVE",
            c.t >= 0,
            inside(c.x, c.y, f),
            k.c.map == map_name,
            k.c.window.in_(windows),
        )
        .group_by(k.c.team_id, k.c.window, c.game_id, c.round, c.side, at, c.ability, c.slot)
        .order_by(k.c.team_id, k.c.window, c.game_id, c.round, c.side, at, c.ability, c.slot)
    )
    return conn.execute(query)


# defense rounds with `least` or more placeable setup casts (no passive or ultimate slot, not before
# the round clock), per team and window; casts count wherever they are cast
def placeable_rounds(
    conn: Connection, k: Table, map_name: str, windows: Collection[str], least: int
) -> CursorResult:
    c, tr = casts.c, detail_team_round.c
    per_round = (
        select(k.c.team_id, k.c.window, c.game_id, c.round)
        .join_from(casts, k, and_(c.game_id == k.c.game_id, c.team_id == k.c.team_id))
        .join(
            detail_team_round,
            and_(tr.game_id == c.game_id, tr.round == c.round, tr.team_id == c.team_id),
        )
        .where(
            c.ability.in_(names_of("placeable")),
            c.slot.not_in(["PASSIVE", "ULTIMATE"]),
            c.t >= 0,
            tr.side == "defender",
            k.c.map == map_name,
            k.c.window.in_(windows),
        )
        .group_by(k.c.team_id, k.c.window, c.game_id, c.round)
        .having(func.count() >= least)
        .subquery()
    )
    query = (
        select(per_round.c.team_id, per_round.c.window, func.count())
        .group_by(per_round.c.team_id, per_round.c.window)
        .order_by(per_round.c.team_id, per_round.c.window)
    )
    return conn.execute(query)


# every setup cast of a team on the map in clock order (no passive, not before the round clock):
# (team, window, game, round, t, ability, slot), the kinds by time and the combos fold these
def cast_times(conn: Connection, k: Table, map_name: str, windows: Collection[str]) -> CursorResult:
    c, tr = casts.c, detail_team_round.c
    keys = (k.c.team_id, k.c.window, c.game_id, c.round, c.t, c.ability, c.slot)
    query = (
        select(*keys)
        .join_from(casts, k, and_(c.game_id == k.c.game_id, c.team_id == k.c.team_id))
        .join(
            detail_team_round,
            and_(tr.game_id == c.game_id, tr.round == c.round, tr.team_id == c.team_id),
        )
        .where(c.slot != "PASSIVE", c.t >= 0, k.c.map == map_name, k.c.window.in_(windows))
        .order_by(*keys, c.player_id)
    )
    return conn.execute(query)


# the rounds a team played on a map, per window and side
def side_rounds(
    conn: Connection, k: Table, map_name: str, windows: Collection[str]
) -> CursorResult:
    tr = detail_team_round.c
    query = (
        select(k.c.team_id, k.c.window, tr.side, func.count())
        .join_from(detail_team_round, k, and_(tr.game_id == k.c.game_id, tr.team_id == k.c.team_id))
        .where(k.c.map == map_name, k.c.window.in_(windows), tr.side.in_(SIDES))
        .group_by(k.c.team_id, k.c.window, tr.side)
        .order_by(k.c.team_id, k.c.window, tr.side)
    )
    return conn.execute(query)


# one map's casts of every window, then its agent rounds, then its team rounds
def map_casts(conn: Connection, k: Table, map_name: str, windows: Collection[str]) -> CursorResult:
    c, tr = casts.c, detail_team_round.c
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
            detail_team_round,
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
    tr = detail_team_round.c
    query = (
        select(k.c.window, k.c.team_id, func.count())
        .join_from(detail_team_round, k, and_(tr.game_id == k.c.game_id, tr.team_id == k.c.team_id))
        .where(k.c.map == map_name, k.c.window.in_(windows))
        .group_by(k.c.window, k.c.team_id)
    )
    return conn.execute(query)


def _positions(k: Table, weapon: Weapon, *cols: object) -> Select:
    sp, tr = sniper_positions.c, detail_team_round.c
    return (
        select(k.c.team_id, k.c.window, k.c.map, *cols)
        .join_from(sniper_positions, k, and_(sp.game_id == k.c.game_id, sp.team_id == k.c.team_id))
        .join(
            detail_team_round,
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
    sp, tr, f = sniper_positions.c, detail_team_round.c, frame_table()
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


# the defense rounds of a team on a map, as the kept windows hold them (team, window, map, rounds)
def defense_rounds(
    conn: Connection, k: Table, map_name: str, windows: Collection[str]
) -> CursorResult:
    tr = detail_team_round.c
    on = and_(tr.game_id == k.c.game_id, tr.team_id == k.c.team_id)
    query = (
        select(k.c.team_id, k.c.window, k.c.map, func.count())
        .join_from(detail_team_round, k, on)
        .where(tr.side == "defender", k.c.map == map_name, k.c.window.in_(windows))
        .group_by(k.c.team_id, k.c.window, k.c.map)
    )
    return conn.execute(query)


# the rounds a defense holder stood in a cell in a time window of `TIME_WINDOWS`
# (team, window, map, time window, cell, rounds)
def holder_window_cells(
    conn: Connection, k: Table, weapon: Weapon, map_name: str, windows: Collection[str]
) -> CursorResult:
    sp, f = sniper_positions.c, frame_table()
    at = cell(sp.x, sp.y, f).label("cell")
    # the last window runs to the end of the round
    i = case(
        *((sp.t < end, n) for n, (_, end) in enumerate(TIME_WINDOWS[:-1])),
        else_=len(TIME_WINDOWS) - 1,
    ).label("i")
    seen = (
        _positions(k, weapon, sp.game_id, sp.round, i, at)
        .join(f, f.c.map == k.c.map)
        .where(
            sp.x.is_not(None),
            sp.t >= 0,
            detail_team_round.c.side == "defender",
            inside(sp.x, sp.y, f),
            k.c.map == map_name,
            k.c.window.in_(windows),
        )
        .distinct()
        .subquery()
    )
    s = seen.c
    query = select(s.team_id, s.window, s.map, s.i, s.cell, func.count()).group_by(
        s.team_id, s.window, s.map, s.i, s.cell
    )
    return conn.execute(query)


# defender positions of a weapon holder on one map, read whole
def defender_positions(conn: Connection, k: Table, weapon: Weapon, map_name: str) -> Sequence[Row]:
    sp = sniper_positions.c
    query = _positions(k, weapon, sp.game_id, sp.round, sp.t, sp.x, sp.y).where(
        detail_team_round.c.side == "defender", sp.t >= 0, sp.x.is_not(None), k.c.map == map_name
    )
    return conn.execute(query).all()


# Attacker rounds by whether the player stood LURK_CM or more from the mean of the other attackers
# alive in one of the LURK_WINDOWS (a window counts with LURK_ALIVE alive). Each round of a player
# is one row, placed in the cell of the first window he lurked in (null when he did not or the
# position is off the image): (team, window, map, player, lurked, cell, rounds)
def lurk_rounds(conn: Connection, k: Table) -> CursorResult:
    ap, f = attacker_positions.c, frame_table()
    part = (k.c.team_id, k.c.window, ap.game_id, ap.round, ap.window_end)
    n = func.count().over(partition_by=part)
    dx = ap.x - (func.sum(ap.x).over(partition_by=part) - ap.x) / (n - 1)
    dy = ap.y - (func.sum(ap.y).over(partition_by=part) - ap.y) / (n - 1)
    far = and_(n >= LURK_ALIVE, dx * dx + dy * dy > LURK_CM**2).label("far")
    placed = case((and_(far, inside(ap.x, ap.y, f)), cell(ap.x, ap.y, f))).label("cell")
    rows = (
        select(
            k.c.team_id,
            k.c.window,
            k.c.map,
            ap.game_id,
            ap.round,
            ap.player_id,
            ap.window_end,
            n.label("n"),
            far,
            placed,
        )
        .join_from(
            attacker_positions, k, and_(ap.game_id == k.c.game_id, ap.team_id == k.c.team_id)
        )
        .outerjoin(f, f.c.map == k.c.map)
        .where(ap.alive, ap.x.is_not(None), ap.window_end.in_(LURK_WINDOWS))
        .subquery("lurk_rows")
    )
    r = rows.c
    first = func.row_number().over(
        partition_by=(r.team_id, r.window, r.game_id, r.round, r.player_id),
        order_by=(r.far.desc(), r.window_end),
    )
    one = (
        select(r.team_id, r.window, r.map, r.player_id, r.far, r.cell, first.label("rn"))
        .where(r.n >= LURK_ALIVE)
        .subquery("lurk_one")
    )
    o = one.c
    keys = (o.team_id, o.window, o.map, o.player_id, o.far, o.cell)
    query = select(*keys, func.count()).where(o.rn == 1).group_by(*keys).order_by(*keys)
    return conn.execute(query)
