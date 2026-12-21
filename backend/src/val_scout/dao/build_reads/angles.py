# Kill angles: the minimap cell a weapon's killer stood in and the cell his victim stood in, as
# cells only. `k` is the kept table, `u` its all-window units.

from typing import TYPE_CHECKING

from sqlalchemy import Integer, and_, cast, distinct, func, select

from val_scout.core.angles import ANGLE_GRID
from val_scout.core.floor import GRID
from val_scout.core.rules import SIDES
from val_scout.dao.build_reads.minimap_sql import cell, frame_table, inside, uv
from val_scout.dao.build_reads.sources import detail_team_round, kills, rosters

if TYPE_CHECKING:
    from collections.abc import Collection

    from sqlalchemy import ColumnElement, Connection, CursorResult, FromClause, Subquery, Table

    from val_scout.schemas.enums import Weapon


def _placed(f: FromClause) -> list:
    kl = kills.c
    return [
        kl.weapon.is_not(None),
        kl.kx.is_not(None),
        kl.vx.is_not(None),
        inside(kl.kx, kl.ky, f),
        inside(kl.vx, kl.vy, f),
    ]


# one row per kill the killer's team made with the weapon, both ends on the image:
# (team, game, side, killer cell, victim cell), in game order
def weapon_kills(conn: Connection, u: Subquery, weapon: Weapon) -> CursorResult:
    kl, tr, f = kills.c, detail_team_round.c, frame_table()
    query = (
        select(
            u.c.team_id,
            u.c.game_id,
            tr.side,
            cell(kl.kx, kl.ky, f).label("from_cell"),
            cell(kl.vx, kl.vy, f).label("to_cell"),
        )
        .join_from(kills, u, and_(kl.game_id == u.c.game_id, kl.killer_team == u.c.team_id))
        .join(
            detail_team_round,
            and_(tr.game_id == kl.game_id, tr.round == kl.round, tr.team_id == kl.killer_team),
        )
        .join(f, f.c.map == u.c.map)
        .where(kl.weapon == weapon.value, tr.side.in_(SIDES), *_placed(f))
        .order_by(u.c.game_id, u.c.team_id, kl.round, kl.t)
    )
    return conn.execute(query)


# a cell of the frame's grid as a cell of the coarser angle grid, same row-major counting
def _coarse(c: ColumnElement[int]) -> ColumnElement[int]:
    k = GRID // ANGLE_GRID
    return cast(func.floor(c / (GRID * k)) * ANGLE_GRID + func.floor((c % GRID) / k), Integer)


# (team, window, map, gun, side, series, killer u, v, victim u, v, metres, killer agent, killer):
# one row per kill a team made with a gun, both ends on the minimap image
def sight_kills(
    conn: Connection, k: Table, map_name: str, windows: Collection[str]
) -> CursorResult:
    kl, tr, ro, f = kills.c, detail_team_round.c, rosters.c, frame_table()
    ku, kv = uv(kl.kx, kl.ky, f)
    vu, vv = uv(kl.vx, kl.vy, f)
    query = (
        select(
            k.c.team_id,
            k.c.window,
            k.c.map,
            kl.weapon,
            tr.side,
            k.c.series_id,
            ku,
            kv,
            vu,
            vv,
            func.sqrt(func.pow(kl.kx - kl.vx, 2) + func.pow(kl.ky - kl.vy, 2)) / 100,
            ro.character_name,
            kl.killer_id,
        )
        .join_from(kills, k, and_(kl.game_id == k.c.game_id, kl.killer_team == k.c.team_id))
        .join(
            detail_team_round,
            and_(tr.game_id == kl.game_id, tr.round == kl.round, tr.team_id == kl.killer_team),
        )
        .join(rosters, and_(ro.game_id == kl.game_id, ro.player_id == kl.killer_id), isouter=True)
        .join(f, f.c.map == k.c.map)
        .where(
            kl.killer_team != kl.victim_team,
            tr.side.in_(SIDES),
            *_placed(f),
            k.c.map == map_name,
            k.c.window.in_(windows),
        )
        .order_by(k.c.team_id, k.c.window, kl.game_id, kl.round, kl.t, kl.victim_id)
    )
    return conn.execute(query)


# (team, window, map, cell, side, kills): the frame-grid cells a weapon's killers stood in
def kill_cells(
    conn: Connection, k: Table, weapon: Weapon, map_name: str, windows: Collection[str]
) -> CursorResult:
    kl, tr, f = kills.c, detail_team_round.c, frame_table()
    at = cell(kl.kx, kl.ky, f).label("cell")
    query = (
        select(k.c.team_id, k.c.window, k.c.map, at, tr.side, func.count())
        .join_from(kills, k, and_(kl.game_id == k.c.game_id, kl.killer_team == k.c.team_id))
        .join(
            detail_team_round,
            and_(tr.game_id == kl.game_id, tr.round == kl.round, tr.team_id == kl.killer_team),
        )
        .join(f, f.c.map == k.c.map)
        .where(
            kl.weapon == weapon.value,
            tr.side.in_(SIDES),
            kl.kx.is_not(None),
            inside(kl.kx, kl.ky, f),
            k.c.map == map_name,
            k.c.window.in_(windows),
        )
        .group_by(k.c.team_id, k.c.window, k.c.map, at, tr.side)
        .order_by(k.c.team_id, k.c.window, at, tr.side)
    )
    return conn.execute(query)


# (team, window, map, side, killer cell, victim cell, kills, series) of the weapon's kills, cells
# on the ANGLE_GRID grid
def angle_cells(
    conn: Connection, k: Table, weapon: Weapon, map_name: str, windows: Collection[str]
) -> CursorResult:
    kl, tr, f = kills.c, detail_team_round.c, frame_table()
    at = _coarse(cell(kl.kx, kl.ky, f)).label("from_cell")
    to = _coarse(cell(kl.vx, kl.vy, f)).label("to_cell")
    query = (
        select(
            k.c.team_id,
            k.c.window,
            k.c.map,
            tr.side,
            at,
            to,
            func.count(),
            func.count(distinct(k.c.series_id)),
        )
        .join_from(kills, k, and_(kl.game_id == k.c.game_id, kl.killer_team == k.c.team_id))
        .join(
            detail_team_round,
            and_(tr.game_id == kl.game_id, tr.round == kl.round, tr.team_id == kl.killer_team),
        )
        .join(f, f.c.map == k.c.map)
        .where(
            kl.weapon == weapon.value,
            tr.side.in_(SIDES),
            *_placed(f),
            k.c.map == map_name,
            k.c.window.in_(windows),
        )
        .group_by(k.c.team_id, k.c.window, k.c.map, tr.side, at, to)
        .order_by(k.c.team_id, k.c.window, tr.side, at, to)
    )
    return conn.execute(query)
