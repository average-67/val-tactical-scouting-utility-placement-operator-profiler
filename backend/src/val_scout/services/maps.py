import math
from collections import Counter, defaultdict
from functools import cache
from typing import TYPE_CHECKING

from sqlalchemy import Double, Integer, String, and_, cast, column, func, select, union_all, values

from val_scout.core.callouts import callouts
from val_scout.core.errors import NotFound
from val_scout.core.floor import GRID, MIN_CELL
from val_scout.dao.build_schema import abilities, casts, kills, plants
from val_scout.schemas.enums import ErrorCode, OutlineLabel
from val_scout.schemas.maps import CalloutEntry, LabelEntry, MapLayer, OutlineOut
from val_scout.services import rows

if TYPE_CHECKING:
    from sqlalchemy import ColumnElement, Connection, FromClause


SIDES = ["attacker", "defender"]
SPAWN_T = -40  # s: buy-phase casts after this, before the round, mark a side's spawn
type Box = tuple[float, float, float, float]  # x0, x1, y0, y1 in centimetres
type Point = tuple[float, float]

THREE_SITES = frozenset({"haven", "lotus"})
CELL = 500.0  # cm: grid cell for the densest-cell seeds
SITE_GAP = 2000.0  # cm: two plant sites are at least this far apart


# Sequential sums and ordered seeds make k-means deterministic.
def sites(points: list[Point], k: int, steps: int = 50) -> tuple[list[Point], list[int]]:
    dense = Counter((math.floor(x / CELL), math.floor(y / CELL)) for x, y in points)
    seeds: list[Point] = []
    for (i, j), _ in sorted(dense.items(), key=lambda kv: (-kv[1], *kv[0])):
        c = ((i + 0.5) * CELL, (j + 0.5) * CELL)
        if all(math.hypot(c[0] - p[0], c[1] - p[1]) >= SITE_GAP for p in seeds):
            seeds.append(c)
        if len(seeds) == k:
            break

    def labels(current_centres: list[Point]) -> list[int]:
        dist = [
            [(x - cx) * (x - cx) + (y - cy) * (y - cy) for cx, cy in current_centres]
            for x, y in points
        ]
        return [d.index(min(d)) for d in dist]

    centres = seeds
    for _ in range(steps):
        near = labels(centres)
        moved = []
        for j, old in enumerate(centres):
            mine = [p for p, lab in zip(points, near, strict=True) if lab == j]
            if not mine:  # a cluster no point is nearest to keeps its centre
                moved.append(old)
                continue
            sx = sy = 0.0
            for x, y in mine:
                sx += x
                sy += y
            moved.append((sx / len(mine), sy / len(mine)))
        if moved == centres:
            break
        centres = moved
    final = labels(centres)
    return centres, [final.count(j) for j in range(len(centres))]


# This outline box defines the 0..1 frame of every map layer.
@cache
def boxes(conn: Connection) -> dict[str, Box]:
    u, a, k = rows.units(conn), abilities.c, kills.c
    kept = select(u.c.game_id, u.c.map).distinct().subquery("kept_games")
    points = union_all(
        select(u.c.map, a.x, a.y).join_from(
            abilities, u, and_(a.game_id == u.c.game_id, a.team_id == u.c.team_id)
        ),
        select(kept.c.map, k.kx, k.ky).join_from(kills, kept, k.game_id == kept.c.game_id),
    ).subquery()
    p = points.c
    quantiles = [func.quantile_cont(p[c], q) for c in ("x", "y") for q in (0.001, 0.999)]
    out = {}
    for m, *q in conn.execute(select(p.map, *quantiles).group_by(p.map)).all():
        x0, x1, y0, y1 = q
        if x0 is None or y0 is None:
            continue
        mx, my = (x1 - x0) * 0.05, (y1 - y0) * 0.05
        # quantiles differ in the last bits between engines: centimetres to 3 decimals
        out[m] = (round(x0 - mx, 3), round(x1 + mx, 3), round(y0 - my, 3), round(y1 + my, 3))
    return out


def box_table(conn: Connection) -> FromClause:
    cols = [column("map", String), *(column(c, Double) for c in ("x0", "x1", "y0", "y1"))]
    return values(*cols, name="boxes").data([(m, *b) for m, b in sorted(boxes(conn).items())])


def _index(v: ColumnElement[float], lo: ColumnElement, hi: ColumnElement) -> ColumnElement:
    return func.least(func.floor((v - lo) / (hi - lo + 1) * GRID), GRID - 1)


# Rows run along y, as in the outline.
def cell(x: ColumnElement[float], y: ColumnElement[float], b: FromClause) -> ColumnElement[int]:
    return cast(_index(y, b.c.y0, b.c.y1) * GRID + _index(x, b.c.x0, b.c.x1), Integer)


def inside(x: ColumnElement[float], y: ColumnElement[float], b: FromClause) -> ColumnElement[bool]:
    return and_(x.between(b.c.x0, b.c.x1), y.between(b.c.y0, b.c.y1))


def cell_of(x: float, y: float, box: Box) -> int:
    x0, x1, y0, y1 = box

    def index(v: float, lo: float, hi: float) -> int:
        return min(max(int((v - lo) / (hi - lo + 1) * GRID), 0), GRID - 1)

    return index(y, y0, y1) * GRID + index(x, x0, x1)


# Spawn positions are inferred from buy-phase casts; landmarks also define a position's stance.
@cache
def counted_landmarks(
    conn: Connection, map_name: str
) -> tuple[dict[str, tuple[float, float, int]], list[tuple[float, float, int]]]:
    u, a, p = rows.units(conn), abilities.c, plants.c
    spawn = (
        select(a.side, func.median(a.x), func.median(a.y), func.count())
        .join_from(abilities, u, and_(a.game_id == u.c.game_id, a.team_id == u.c.team_id))
        .where(u.c.map == map_name, a.t > SPAWN_T, a.t < 0, a.x.is_not(None))
        .group_by(a.side)
    )
    spawns = {side: (x, y, n) for side, x, y, n in conn.execute(spawn) if side in SIDES}
    query = (
        select(p.x, p.y)
        .join_from(plants, u, and_(p.game_id == u.c.game_id, p.team_id == u.c.team_id))
        .where(u.c.map == map_name, p.x.is_not(None))
        .order_by(p.game_id, p.round, p.t, p.x, p.y)
    )
    xy = [(x, y) for x, y in conn.execute(query).all()]
    k = 3 if map_name in THREE_SITES else 2
    if len(xy) < k * 5:
        return spawns, []
    centres, counts = sites(xy, k)
    return spawns, [(x, y, n) for (x, y), n in zip(centres, counts, strict=True)]


def landmarks(conn: Connection, map_name: str) -> tuple[dict[str, Point], list[Point]]:
    spawns, found = counted_landmarks(conn, map_name)
    return {side: (x, y) for side, (x, y, _) in spawns.items()}, [(x, y) for x, y, _ in found]


# Bin positions using the unrounded outline box.
def outline(conn: Connection, map_name: str, bins: int = 96) -> OutlineOut:
    u, a, k = rows.units(conn), abilities.c, kills.c
    kept = select(u.c.game_id, u.c.map).distinct().subquery("kept_games")
    points = union_all(
        select(a.x, a.y)
        .join_from(abilities, u, and_(a.game_id == u.c.game_id, a.team_id == u.c.team_id))
        .where(u.c.map == map_name),
        select(k.kx, k.ky)
        .join_from(kills, kept, k.game_id == kept.c.game_id)
        .where(kept.c.map == map_name),
    ).subquery()
    x, y = points.c.x, points.c.y
    q = func.quantile_cont
    quantiles = select(q(x, 0.001), q(x, 0.999), q(y, 0.001), q(y, 0.999))
    qx0, qx1, qy0, qy1 = conn.execute(quantiles).one()
    if qx0 is None or qy0 is None:
        raise NotFound(ErrorCode.map_not_found, map=map_name)
    mx, my = (qx1 - qx0) * 0.05, (qy1 - qy0) * 0.05
    box = (qx0 - mx, qx1 + mx, qy0 - my, qy1 + my)

    def index(v: ColumnElement[float], lo: float, hi: float) -> ColumnElement[int]:
        return cast(func.least(func.floor((v - lo) / (hi - lo + 1) * bins), bins - 1), Integer)

    i, j = index(x, box[0], box[1]).label("i"), index(y, box[2], box[3]).label("j")
    query = (
        select(i, j, func.count())
        .where(x.between(box[0], box[1]), y.between(box[2], box[3]))
        .group_by(i, j)
        .order_by(i, j)
    )
    names = {"attacker": OutlineLabel.attacker_spawn, "defender": OutlineLabel.defender_spawn}
    spawns, found = counted_landmarks(conn, map_name)
    labels = [LabelEntry(label=names[sd], x=x_, y=y_, n=n) for sd, (x_, y_, n) in spawns.items()]
    labels += [
        LabelEntry(label=OutlineLabel.plant_site, x=round(x_, 3), y=round(y_, 3), n=n)
        for x_, y_, n in found
    ]
    return OutlineOut(
        map=map_name,
        bins=bins,
        # quantiles differ in the last bits between engines: centimetres to 3 decimals
        **{k_: round(v, 3) for k_, v in zip(("x0", "x1", "y0", "y1"), box, strict=True)},
        cells=[tuple(r) for r in conn.execute(query)],
        labels=sorted(labels, key=lambda lb: (lb.label, lb.x, lb.y)),
        callout_grid=GRID,
        callouts=[CalloutEntry(name=n, cell=c) for n, c in callouts(map_name)],
    )


# Only cells meeting the privacy floor are included.
@cache
def cast_cells(conn: Connection) -> dict[tuple[str, str, str], list[tuple[int, str, str, int]]]:
    k, c, b = rows.kept(conn), casts.c, box_table(conn)
    at = cell(c.x, c.y, b).label("cell")
    n = func.count().label("n")
    query = (
        select(k.c.team_id, k.c.window, k.c.map, at, c.side, c.ability, n)
        .join_from(casts, k, and_(c.game_id == k.c.game_id, c.team_id == k.c.team_id))
        .join(b, b.c.map == k.c.map)
        .where(inside(c.x, c.y, b), c.side.in_(SIDES), c.ability.is_not(None))
        .group_by(k.c.team_id, k.c.window, k.c.map, at, c.side, c.ability)
        .having(n >= MIN_CELL)
    )
    out = defaultdict(list)
    for team, window, m, at_, side, ability, count in conn.execute(query):
        out[team, window, m].append((at_, side, ability, count))
    return out


# Side and extra-column values are indices into the layer's name tables.
def layer(found: list[tuple], extra: str | None = None) -> MapLayer:
    names = {"side": SIDES}
    if extra:
        names[extra] = sorted({r[2] for r in found})
    shown = sorted(
        [r[0], SIDES.index(r[1]), *([names[extra].index(r[2])] if extra else []), r[-1]]
        for r in found
    )
    columns = ["cell", "side", *([extra] if extra else []), "count"]
    return MapLayer(grid=GRID, columns=columns, rows=shown, names=names)


def build(conn: Connection, team: str, window: str, map_name: str) -> MapLayer:
    return layer(cast_cells(conn).get((team, window, map_name), []), "ability")
