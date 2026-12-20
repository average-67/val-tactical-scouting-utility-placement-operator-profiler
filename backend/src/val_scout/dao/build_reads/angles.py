# Kill angles: the minimap cell a weapon's killer stood in and the cell his victim stood in, as
# cells only. `k` is the kept table, `u` its all-window units.

from typing import TYPE_CHECKING

from sqlalchemy import and_, distinct, func, select

from val_scout.core.rules import SIDES
from val_scout.dao.build_reads.minimap_sql import cell, frame_table, inside
from val_scout.dao.build_reads.sources import kills, team_round

if TYPE_CHECKING:
    from collections.abc import Collection

    from sqlalchemy import Connection, CursorResult, FromClause, Subquery, Table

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
    kl, tr, f = kills.c, team_round.c, frame_table()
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
            team_round,
            and_(tr.game_id == kl.game_id, tr.round == kl.round, tr.team_id == kl.killer_team),
        )
        .join(f, f.c.map == u.c.map)
        .where(kl.weapon == weapon.value, tr.side.in_(SIDES), *_placed(f))
        .order_by(u.c.game_id, u.c.team_id, kl.round, kl.t)
    )
    return conn.execute(query)


# (team, window, map, side, killer cell, victim cell, kills, series) of the weapon's kills
def angle_cells(
    conn: Connection, k: Table, weapon: Weapon, map_name: str, windows: Collection[str]
) -> CursorResult:
    kl, tr, f = kills.c, team_round.c, frame_table()
    at, to = cell(kl.kx, kl.ky, f).label("from_cell"), cell(kl.vx, kl.vy, f).label("to_cell")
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
            team_round,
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
