import math
from collections import Counter, defaultdict
from functools import cache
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

from val_scout.core.callouts import callouts
from val_scout.core.errors import NotFound
from val_scout.core.floor import GRID, MIN_CELL
from val_scout.core.minimaps import MINIMAPS, frame_image
from val_scout.dao.build_schema import abilities, casts, kills, plants
from val_scout.schemas.enums import ErrorCode, OutlineLabel
from val_scout.schemas.maps import (
    AbilityCasts,
    CalloutEntry,
    Frame,
    LabelEntry,
    MapLayer,
    OutlineOut,
    UtilityLayer,
)
from val_scout.services import rows

if TYPE_CHECKING:
    from sqlalchemy import ColumnElement, Connection, FromClause, Select


SIDES = ["attacker", "defender"]
SPAWN_T = -40  # s: buy-phase casts after this, before the round, mark a side's spawn
type Point = tuple[float, float]

THREE_SITES = frozenset({"haven", "lotus"})
OFF_IMAGE_SHARE = 0.01  # at most 1 in 100 positions of a map may fall off its image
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


# Bin positions on a data-derived box: the fallback drawing; the layers use the catalog minimap.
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
        frame=Frame(image=frame_image(map_name), grid=GRID),
        callouts=[CalloutEntry(name=n, cell=c) for n, c in callouts(map_name)],
    )


# Only cells meeting the privacy floor are included.
@cache
def cast_cells(conn: Connection) -> dict[tuple[str, str, str], list[tuple[int, str, str, int]]]:
    k, c, f = rows.kept(conn), casts.c, frame_table()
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
    out = defaultdict(list)
    for team, window, m, at_, side, ability, count in conn.execute(query):
        out[team, window, m].append((at_, side, ability, count))
    return out


# Side and extra-column values are indices into the layer's name tables.
def layer(map_name: str, found: list[tuple], extra: str | None = None) -> MapLayer:
    names = {"side": SIDES}
    if extra:
        names[extra] = sorted({r[2] for r in found})
    shown = sorted(
        [r[0], SIDES.index(r[1]), *([names[extra].index(r[2])] if extra else []), r[-1]]
        for r in found
    )
    columns = ["cell", "side", *([extra] if extra else []), "count"]
    return MapLayer(
        grid=GRID,
        frame=Frame(image=frame_image(map_name), grid=GRID),
        columns=columns,
        rows=shown,
        names=names,
        u=[round((r[0] % GRID + 0.5) / GRID, 4) for r in shown],
        v=[round((r[0] // GRID + 0.5) / GRID, 4) for r in shown],
    )


# every cast of each ability, drawn or not: the same count as the spots table's `uses`
@cache
def cast_totals(conn: Connection) -> dict[tuple[str, str, str], Counter[str]]:
    k, c = rows.kept(conn), casts.c
    query = (
        select(k.c.team_id, k.c.window, k.c.map, c.ability, func.count())
        .join_from(casts, k, and_(c.game_id == k.c.game_id, c.team_id == k.c.team_id))
        .where(c.ability.is_not(None))
        .group_by(k.c.team_id, k.c.window, k.c.map, c.ability)
    )
    out: dict[tuple[str, str, str], Counter[str]] = defaultdict(Counter)
    for team, window, m, ability, n in conn.execute(query):
        out[team, window, m][ability] = n
    return out


def build(conn: Connection, team: str, window: str, map_name: str) -> UtilityLayer:
    found = cast_cells(conn).get((team, window, map_name), [])
    drawn: Counter[str] = Counter()
    for _, _, ability, n in found:
        drawn[ability] += n
    totals = cast_totals(conn).get((team, window, map_name), Counter())
    abilities_cast = [
        AbilityCasts(ability=a, casts_total=n, casts_drawn=drawn[a])
        for a, n in sorted(totals.items(), key=lambda kv: (-kv[1], kv[0]))
    ]
    base = layer(map_name, found, "ability")
    return UtilityLayer(**dict(base), abilities=abilities_cast)
