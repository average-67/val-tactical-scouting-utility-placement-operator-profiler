# Positions of the kept maps placed on the catalog minimap in SQL, and the reads over them. `k` is
# the kept table, `u` its all-window units.

from typing import TYPE_CHECKING

from sqlalchemy import (
    Double,
    Integer,
    String,
    and_,
    case,
    cast,
    column,
    func,
    select,
    union_all,
    values,
)

from val_scout.core.floor import GRID, MIN_CELL
from val_scout.core.minimaps import MINIMAPS
from val_scout.core.rules import ROUND_SECONDS
from val_scout.dao.build_schema import (
    abilities,
    casts,
    kills,
    loadouts,
    plants,
    sniper_positions,
    team_round,
)

if TYPE_CHECKING:
    from collections.abc import Sequence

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

SIDES = ["attacker", "defender"]
SPAWN_T = -40  # s: buy-phase casts after this, before the round, mark a side's spawn
OFF_IMAGE_SHARE = 0.01  # at most 1 in 100 positions of a map may fall off its image


# Every position is placed on the catalog minimap of its map; one off the image raises.
def frame_table() -> FromClause:
    names = ("xm", "ym", "xs", "ys")
    cols = [column("map", String), *(column(c, Double) for c in names)]
    data = [(k, m.x_mult, m.y_mult, m.x_add, m.y_add) for k, m in sorted(MINIMAPS.items())]
    return values(*cols, name="frames").data(data)


def _uv(x: ColumnElement[float], y: ColumnElement[float], f: FromClause) -> tuple:
    return y * f.c.xm + f.c.xs, x * f.c.ym + f.c.ys


def _index(v: ColumnElement[float]) -> ColumnElement:
    return func.least(func.floor(v * GRID), GRID - 1)


# Rows run down from the top of the image, as its cells are counted.
def cell(x: ColumnElement[float], y: ColumnElement[float], f: FromClause) -> ColumnElement[int]:
    u, v = _uv(x, y, f)
    return cast(_index(v) * GRID + _index(u), Integer)


def inside(x: ColumnElement[float], y: ColumnElement[float], f: FromClause) -> ColumnElement[bool]:
    u, v = _uv(x, y, f)
    return and_(u.between(0, 1), v.between(0, 1))


# A few positions are off the image (a fall from the map's edge, a bad sample) and are dropped; a
# map with more than OFF_IMAGE_SHARE of them has the wrong transform and raises.
# `query` is the position table joined to the frames.
def require_inside(
    conn: Connection, query: Select, x: ColumnElement[float], y: ColumnElement[float], f: FromClause
) -> None:
    off = func.sum(case((inside(x, y, f), 0), else_=1))
    found = (
        query.with_only_columns(f.c.map, func.count(), off).where(x.is_not(None)).group_by(f.c.map)
    )
    for name, total, n in conn.execute(found):
        if n > total * OFF_IMAGE_SHARE:
            msg = f"{name}: {n} of {total} positions are off the minimap"
            raise ValueError(msg)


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


def _outline_points(u: Subquery, map_name: str) -> Subquery:
    a, k = abilities.c, kills.c
    kept = select(u.c.game_id, u.c.map).distinct().subquery("kept_games")
    return union_all(
        select(a.x, a.y)
        .join_from(abilities, u, and_(a.game_id == u.c.game_id, a.team_id == u.c.team_id))
        .where(u.c.map == map_name),
        select(k.kx, k.ky)
        .join_from(kills, kept, k.game_id == kept.c.game_id)
        .where(kept.c.map == map_name),
    ).subquery()


# the 0.1% and 99.9% quantiles of x and of y over the map's casts and kills
def outline_quantiles(conn: Connection, u: Subquery, map_name: str) -> Row:
    points = _outline_points(u, map_name)
    x, y = points.c.x, points.c.y
    q = func.quantile_cont
    quantiles = select(q(x, 0.001), q(x, 0.999), q(y, 0.001), q(y, 0.999))
    return conn.execute(quantiles).one()


# the count of positions in each bin of the box (x0, x1, y0, y1)
def outline_cells(
    conn: Connection, u: Subquery, map_name: str, box: tuple[float, float, float, float], bins: int
) -> CursorResult:
    points = _outline_points(u, map_name)
    x, y = points.c.x, points.c.y
    x0, x1, y0, y1 = box

    def index(v: ColumnElement[float], lo: float, hi: float) -> ColumnElement[int]:
        return cast(func.least(func.floor((v - lo) / (hi - lo + 1) * bins), bins - 1), Integer)

    i, j = index(x, x0, x1).label("i"), index(y, y0, y1).label("j")
    query = (
        select(i, j, func.count())
        .where(x.between(x0, x1), y.between(y0, y1))
        .group_by(i, j)
        .order_by(i, j)
    )
    return conn.execute(query)


# Only cells meeting the privacy floor are included.
def cast_cells(conn: Connection, k: Table) -> CursorResult:
    c, f = casts.c, frame_table()
    at = cell(c.x, c.y, f).label("cell")
    n = func.count().label("n")
    joined = (
        select(k.c.map)
        .join_from(casts, k, and_(c.game_id == k.c.game_id, c.team_id == k.c.team_id))
        .join(f, f.c.map == k.c.map)
    )
    require_inside(conn, joined, c.x, c.y, f)
    query = (
        joined.with_only_columns(k.c.team_id, k.c.window, k.c.map, at, c.side, c.ability, n)
        .where(c.x.is_not(None), c.side.in_(SIDES), c.ability.is_not(None))
        .group_by(k.c.team_id, k.c.window, k.c.map, at, c.side, c.ability)
        .having(n >= MIN_CELL)
    )
    return conn.execute(query)


# one map's casts of every window, then its agent rounds, then its team rounds
def map_casts(conn: Connection, k: Table, map_name: str) -> CursorResult:
    c, tr = casts.c, team_round.c
    cols = (c.game_id, c.round, c.t, c.player_id, c.side, c.ability, c.x, c.y, c.agent, c.slot)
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
        .where(k.c.map == map_name)
        .order_by(k.c.window, c.game_id, c.round, c.t, c.player_id, c.ability, c.x, c.y)
    )
    return conn.execute(query)


def map_agent_rounds(conn: Connection, k: Table, map_name: str) -> CursorResult:
    lo = loadouts.c
    query = (
        select(k.c.window, lo.agent, lo.game_id, lo.round, lo.team_id, lo.side)
        .distinct()
        .join_from(loadouts, k, and_(lo.game_id == k.c.game_id, lo.team_id == k.c.team_id))
        .where(k.c.map == map_name, lo.agent.is_not(None))
    )
    return conn.execute(query)


def map_team_rounds(conn: Connection, k: Table, map_name: str) -> CursorResult:
    tr = team_round.c
    query = (
        select(k.c.window, k.c.team_id, func.count())
        .join_from(team_round, k, and_(tr.game_id == k.c.game_id, tr.team_id == k.c.team_id))
        .where(k.c.map == map_name)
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


# a weapon holder's cells (team, window, map, cell, side, count) with `MIN_CELL` positions
def holder_cells(conn: Connection, k: Table, weapon: Weapon) -> CursorResult:
    sp, tr, f = sniper_positions.c, team_round.c, frame_table()
    at = cell(sp.x, sp.y, f).label("cell")
    n = func.count().label("n")
    joined = _positions(k, weapon, k.c.map).join(f, f.c.map == k.c.map)
    require_inside(conn, joined, sp.x, sp.y, f)
    query = (
        _positions(k, weapon, at, tr.side, n)
        .join(f, f.c.map == k.c.map)
        .where(sp.x.is_not(None), tr.side.in_(SIDES))
        .group_by(k.c.team_id, k.c.window, k.c.map, at, tr.side)
        .having(n >= MIN_CELL)
    )
    return conn.execute(query)


# defender positions of a weapon holder, read whole
def defender_positions(conn: Connection, k: Table, weapon: Weapon) -> Sequence[Row]:
    sp = sniper_positions.c
    query = _positions(k, weapon, sp.game_id, sp.round, sp.t, sp.x, sp.y).where(
        team_round.c.side == "defender", sp.t >= 0, sp.x.is_not(None)
    )
    return conn.execute(query).all()
