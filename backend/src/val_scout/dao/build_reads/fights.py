from typing import TYPE_CHECKING

from sqlalchemy import Integer, and_, cast, func, literal, select, union_all

from val_scout.core.rules import SIDES, STAND_SECONDS
from val_scout.dao.build_reads.joins import in_game, in_round
from val_scout.dao.build_reads.minimap_sql import cell, frame_table, inside
from val_scout.dao.build_reads.sources import (
    damage_events,
    defender_positions,
    defuses,
    detail_team_round,
    kills,
    loadouts,
    plants,
    rosters,
    team_round,
)

if TYPE_CHECKING:
    from collections.abc import Collection

    from sqlalchemy import Connection, CursorResult, Select, Table


def _games(k: Table) -> Select:
    return select(k.c.game_id).distinct()


def player_rounds(conn: Connection, k: Table) -> CursorResult:
    lo, tr = loadouts.c, team_round.c
    query = (
        select(
            lo.game_id,
            lo.round,
            lo.team_id,
            lo.player_id,
            lo.side,
            lo.agent,
            lo["items"],
            tr.won,
            tr.buy,
        )
        .join_from(
            loadouts,
            team_round,
            and_(tr.game_id == lo.game_id, tr.round == lo.round, tr.team_id == lo.team_id),
        )
        .where(lo.game_id.in_(_games(k)))
    )
    return conn.execute(query)


def round_kills(conn: Connection, k: Table) -> CursorResult:
    kl = kills.c
    query = (
        select(
            kl.game_id,
            kl.round,
            kl.t,
            kl.killer_id,
            kl.killer_team,
            kl.victim_id,
            kl.victim_team,
            kl.weapon,
        )
        .where(kl.game_id.in_(_games(k)))
        .order_by(kl.game_id, kl.round, kl.t, kl.killer_id, kl.victim_id)
    )
    return conn.execute(query)


# (amount, head hits, all hits), other team only
def round_damage(conn: Connection, k: Table) -> CursorResult:
    d = damage_events.c
    hit = d.body_part.in_(("head", "body", "leg"))
    keys = (d.game_id, d.round, d.attacker_id, d.victim_id)
    query = (
        select(
            *keys,
            func.sum(d.amount),
            func.sum(cast(d.body_part == "head", Integer)),
            func.sum(cast(hit, Integer)),
        )
        .where(d.game_id.in_(_games(k)), d.attacker_team != d.victim_team)
        .group_by(*keys)
    )
    return conn.execute(query)


# each row: game, attacker, his team, victim, his team, amount; other team only
def duel_damage(conn: Connection, k: Table) -> CursorResult:
    d = damage_events.c
    keys = (d.game_id, d.attacker_id, d.attacker_team, d.victim_id, d.victim_team)
    query = (
        select(*keys, func.sum(d.amount))
        .where(d.game_id.in_(_games(k)), d.attacker_team != d.victim_team)
        .group_by(*keys)
    )
    return conn.execute(query)


# (team, window, map, player, cell, rounds), `STAND_SECONDS` into the round
def defence_cells(conn: Connection, k: Table) -> CursorResult:
    dp, f = defender_positions.c, frame_table()
    at = cell(dp.x, dp.y, f)
    keys = (k.c.team_id, k.c.window, k.c.map, dp.player_id, at)
    query = (
        select(*keys, func.count())
        .join_from(defender_positions, k, in_game(dp, k))
        .join(f, f.c.map == k.c.map)
        .where(dp.alive, dp.window_end == STAND_SECONDS, inside(dp.x, dp.y, f))
        .group_by(*keys)
    )
    return conn.execute(query)


# each row: game, team, window, map, won
def kept_maps(conn: Connection, k: Table) -> CursorResult:
    return conn.execute(select(k.c.game_id, k.c.team_id, k.c.window, k.c.map, k.c.won).distinct())


# each row: game, round, player, kind
def round_objectives(conn: Connection, k: Table) -> CursorResult:
    pl, df = plants.c, defuses.c
    planted = select(pl.game_id, pl.round, pl.player_id, literal("plants")).where(
        pl.game_id.in_(_games(k))
    )
    defused = select(df.game_id, df.round, df.player_id, literal("defuses")).where(
        df.game_id.in_(_games(k)), df.step == "finish"
    )
    return conn.execute(union_all(planted, defused))


def _fight_cells(k: Table, map_name: str, windows: Collection[str], kind: str) -> Select:
    kl, tr, f = kills.c, detail_team_round.c, frame_table()
    team, who, x, y = (
        (kl.killer_team, kl.killer_id, kl.kx, kl.ky)
        if kind == "kill"
        else (kl.victim_team, kl.victim_id, kl.vx, kl.vy)
    )
    at = cell(x, y, f).label("cell")
    gun = func.coalesce(kl.weapon, "ability").label("weapon")
    agent = rosters.c.character_name
    keys = (k.c.team_id, k.c.window, tr.side)
    return (
        select(
            *keys,
            literal(kind).label("kind"),
            at,
            gun,
            who.label("player"),
            agent.label("agent"),
            func.count().label("n"),
        )
        .join_from(kills, k, and_(kl.game_id == k.c.game_id, team == k.c.team_id))
        .join(
            detail_team_round,
            in_round(kl, team),
        )
        .join(
            rosters,
            and_(rosters.c.game_id == kl.game_id, rosters.c.player_id == who),
            isouter=True,
        )
        .join(f, f.c.map == k.c.map)
        .where(
            kl.killer_team != kl.victim_team,
            tr.side.in_(SIDES),
            x.is_not(None),
            inside(x, y, f),
            k.c.map == map_name,
            k.c.window.in_(windows),
        )
        .group_by(*keys, at, gun, who, agent)
    )


# each row: team, window, side, "kill" or "death", cell, weapon, player, agent, count
def fight_cells(
    conn: Connection, k: Table, map_name: str, windows: Collection[str]
) -> CursorResult:
    both = union_all(*(_fight_cells(k, map_name, windows, kind) for kind in ("kill", "death")))
    return conn.execute(both)
