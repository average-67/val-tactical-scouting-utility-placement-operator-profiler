# Where a team's damaging abilities hit players: the cell the victim stood in, counted in rounds.
# `k` is the kept table, `u` its all-window units.

from typing import TYPE_CHECKING

from sqlalchemy import String, and_, cast, distinct, func, select

from val_scout.core.abilities import CLASS_OF
from val_scout.core.rules import SIDES
from val_scout.dao.build_reads.minimap_sql import cell, frame_table, inside
from val_scout.dao.build_reads.sources import casts, damage_events, detail_team_round

if TYPE_CHECKING:
    from collections.abc import Collection

    from sqlalchemy import Connection, CursorResult, Subquery, Table


# the abilities that can hurt: damage sources that are classed utility (weapons and ultimates are
# not)
def _damaging() -> list[str]:
    return sorted(CLASS_OF)


# (team, game, round, side, ability, victim cell), one row per round and cell with a hit
def hit_rounds(conn: Connection, u: Subquery) -> CursorResult:
    d, tr, f = damage_events.c, detail_team_round.c, frame_table()
    query = (
        select(
            u.c.team_id,
            u.c.game_id,
            d.round,
            tr.side,
            d.damage_source,
            cell(d.vx, d.vy, f).label("cell"),
        )
        .join_from(damage_events, u, and_(d.game_id == u.c.game_id, d.attacker_team == u.c.team_id))
        .join(
            detail_team_round,
            and_(tr.game_id == d.game_id, tr.round == d.round, tr.team_id == d.attacker_team),
        )
        .join(f, f.c.map == u.c.map)
        .where(
            d.damage_source.in_(_damaging()),
            d.vx.is_not(None),
            tr.side.in_(SIDES),
            inside(d.vx, d.vy, f),
        )
        .distinct()
        .order_by(u.c.game_id, u.c.team_id, d.round, d.damage_source)
    )
    return conn.execute(query)


# (team, game, round, side, ability) of every round the team cast the ability in
def used_rounds(conn: Connection, u: Subquery) -> CursorResult:
    c, tr = casts.c, detail_team_round.c
    query = (
        select(u.c.team_id, u.c.game_id, c.round, tr.side, c.ability)
        .join_from(casts, u, and_(c.game_id == u.c.game_id, c.team_id == u.c.team_id))
        .join(
            detail_team_round,
            and_(tr.game_id == c.game_id, tr.round == c.round, tr.team_id == c.team_id),
        )
        .where(c.ability.in_(_damaging()), tr.side.in_(SIDES))
        .distinct()
        .order_by(u.c.game_id, u.c.team_id, c.round, c.ability)
    )
    return conn.execute(query)


# (team, window, map, side, ability, victim cell, rounds with a hit) of the kept windows
def hit_cells(conn: Connection, k: Table, map_name: str, windows: Collection[str]) -> CursorResult:
    d, tr, f = damage_events.c, detail_team_round.c, frame_table()
    at = cell(d.vx, d.vy, f).label("cell")
    rounds = func.count(distinct(d.game_id + "/" + cast(d.round, String))).label("rounds")
    query = (
        select(k.c.team_id, k.c.window, k.c.map, tr.side, d.damage_source, at, rounds)
        .join_from(damage_events, k, and_(d.game_id == k.c.game_id, d.attacker_team == k.c.team_id))
        .join(
            detail_team_round,
            and_(tr.game_id == d.game_id, tr.round == d.round, tr.team_id == d.attacker_team),
        )
        .join(f, f.c.map == k.c.map)
        .where(
            d.damage_source.in_(_damaging()),
            d.vx.is_not(None),
            tr.side.in_(SIDES),
            inside(d.vx, d.vy, f),
            k.c.map == map_name,
            k.c.window.in_(windows),
        )
        .group_by(k.c.team_id, k.c.window, k.c.map, tr.side, d.damage_source, at)
        .order_by(k.c.team_id, k.c.window, tr.side, d.damage_source, at)
    )
    return conn.execute(query)


# (team, window, map, side, ability, rounds with a cast) of the kept windows
def used_counts(
    conn: Connection, k: Table, map_name: str, windows: Collection[str]
) -> CursorResult:
    c, tr = casts.c, detail_team_round.c
    rounds = func.count(distinct(c.game_id + "/" + cast(c.round, String))).label("rounds")
    query = (
        select(k.c.team_id, k.c.window, k.c.map, tr.side, c.ability, rounds)
        .join_from(casts, k, and_(c.game_id == k.c.game_id, c.team_id == k.c.team_id))
        .join(
            detail_team_round,
            and_(tr.game_id == c.game_id, tr.round == c.round, tr.team_id == c.team_id),
        )
        .where(
            c.ability.in_(_damaging()),
            tr.side.in_(SIDES),
            k.c.map == map_name,
            k.c.window.in_(windows),
        )
        .group_by(k.c.team_id, k.c.window, k.c.map, tr.side, c.ability)
    )
    return conn.execute(query)
