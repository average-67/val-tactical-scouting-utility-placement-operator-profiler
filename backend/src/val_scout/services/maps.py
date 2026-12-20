import math
from collections import Counter
from functools import cache
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.callouts import near
from val_scout.core.evidence import Share
from val_scout.core.floor import GRID
from val_scout.core.minimaps import frame_image
from val_scout.core.points import Point
from val_scout.core.rules import OFF_IMAGE_SHARE, SIDES
from val_scout.dao.build_reads import positions as position_reads
from val_scout.dao.run_cache import ByWindow, per_run
from val_scout.schemas.enums import Side
from val_scout.schemas.maps import AnyCell, Frame, MapLayer, UtilityLayer
from val_scout.services import combos, hits, rows, utility_stack

if TYPE_CHECKING:
    from collections.abc import Iterable

    from sqlalchemy import Connection


class CellCount(NamedTuple):
    cell: int
    side: str
    count: int
    ability: str = ""
    rounds: int = 0  # rounds with a cast of the ability in the cell
    total: int = 0  # the team's rounds on the map on that side


THREE_SITES = frozenset({"haven", "lotus"})
CELL = 500.0  # cm: grid cell for the densest-cell seeds
SITE_GAP = 2000.0  # cm: two plant sites are at least this far apart


# Sequential sums and ordered seeds make k-means deterministic.
def sites(points: list[Point], k: int, steps: int = 50) -> tuple[list[Point], list[int]]:
    dense = Counter((math.floor(x / CELL), math.floor(y / CELL)) for x, y in points)
    seeds: list[Point] = []
    for (i, j), _ in sorted(dense.items(), key=lambda kv: (-kv[1], *kv[0])):
        c = Point((i + 0.5) * CELL, (j + 0.5) * CELL)
        if all(math.hypot(c.x - p.x, c.y - p.y) >= SITE_GAP for p in seeds):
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
            moved.append(Point(sx / len(mine), sy / len(mine)))
        if moved == centres:
            break
        centres = moved
    final = labels(centres)
    return centres, [final.count(j) for j in range(len(centres))]


# A few positions are off the image (a fall from the map's edge, a bad sample) and are dropped; a
# map with more than OFF_IMAGE_SHARE of them has the wrong transform and raises.
# `found` is (map, positions, off the image) per map.
def require_inside(found: Iterable[tuple[str, int, int]]) -> None:
    for name, total, n in found:
        if n > total * OFF_IMAGE_SHARE:
            msg = f"{name}: {n} of {total} positions are off the minimap"
            raise ValueError(msg)


# Spawn positions are inferred from buy-phase casts; landmarks also define a position's stance.
@per_run
@cache
def counted_landmarks(
    conn: Connection, map_name: str
) -> tuple[dict[str, tuple[float, float, int]], list[tuple[float, float, int]]]:
    u = rows.units(conn)
    spawns = {
        side: (x, y, n)
        for side, x, y, n in position_reads.spawns(conn, u, map_name)
        if side in SIDES
    }
    xy = [Point(x, y) for x, y in position_reads.plant_points(conn, u, map_name)]
    k = 3 if map_name in THREE_SITES else 2
    if len(xy) < k * 5:
        return spawns, []
    centres, counts = sites(xy, k)
    return spawns, [(x, y, n) for (x, y), n in zip(centres, counts, strict=True)]


def landmarks(conn: Connection, map_name: str) -> tuple[dict[str, Point], list[Point]]:
    spawns, found = counted_landmarks(conn, map_name)
    return {side: Point(x, y) for side, (x, y, _) in spawns.items()}, [
        Point(x, y) for x, y, _ in found
    ]


@per_run
@cache
def _casts_inside(conn: Connection) -> None:
    require_inside(position_reads.cast_off_image(conn, rows.kept(conn)))


# the cells of a map's windows; a job holds its own windows only
def _read_cells(
    conn: Connection, map_name: str, windows: list[str]
) -> dict[str, dict[tuple[str, str, str], list[CellCount]]]:
    _casts_inside(conn)
    out: dict[str, dict[tuple[str, str, str], list[CellCount]]] = {w: {} for w in windows}
    totals = {w: utility_stack.side_totals(conn, map_name, w) for w in windows}
    for team, window, m, at_, side, ability, count, rounds in position_reads.cast_cells(
        conn, rows.kept(conn), map_name, windows
    ):
        total = totals[window].get((team, side), 0)
        out[window].setdefault((team, window, m), []).append(
            CellCount(at_, side, count, ability, rounds, total)
        )
    return out


cast_cells = per_run(ByWindow(_read_cells))


def _read_any(
    conn: Connection, map_name: str, windows: list[str]
) -> dict[str, dict[tuple[str, str, str], list[AnyCell]]]:
    out: dict[str, dict[tuple[str, str, str], list[AnyCell]]] = {w: {} for w in windows}
    totals = {w: utility_stack.side_totals(conn, map_name, w) for w in windows}
    for team, window, m, at_, side, rounds in position_reads.cast_cells_any(
        conn, rows.kept(conn), map_name, windows
    ):
        share = Share(count=rounds, total=totals[window].get((team, side), 0))
        out[window].setdefault((team, window, m), []).append(
            AnyCell(cell=at_, side=Side(side), rounds=share)
        )
    for found in out.values():
        for cells in found.values():
            cells.sort(key=lambda a: (a.cell, a.side))
    return out


any_cells = per_run(ByWindow(_read_any))


# Side and extra-column values are indices into the layer's name tables.
def layer(map_name: str, found: list[CellCount], *, with_ability: bool = False) -> MapLayer:
    names = {"side": SIDES}
    if with_ability:
        names["ability"] = sorted({r.ability for r in found})
    if with_ability:
        # the nearest callout of each cell, or its area when none is near
        names["callout"] = sorted({near(map_name, r.cell) or "" for r in found})
    shown = sorted(
        [
            r.cell,
            SIDES.index(r.side),
            *(
                [
                    names["ability"].index(r.ability),
                    names["callout"].index(near(map_name, r.cell) or ""),
                    r.rounds,
                    r.total,
                ]
                if with_ability
                else []
            ),
            r.count,
        ]
        for r in found
    )
    columns = [
        "cell",
        "side",
        *(["ability", "callout", "rounds", "total"] if with_ability else []),
        "count",
    ]
    return MapLayer(
        grid=GRID,
        frame=Frame(image=frame_image(map_name), grid=GRID),
        columns=columns,
        rows=shown,
        names=names,
        u=[round((r[0] % GRID + 0.5) / GRID, 4) for r in shown],
        v=[round((r[0] // GRID + 0.5) / GRID, 4) for r in shown],
    )


def build(conn: Connection, team: str, window: str, map_name: str) -> UtilityLayer:
    found = layer(
        map_name,
        cast_cells(conn, map_name, window).get((team, window, map_name), []),
        with_ability=True,
    )
    return UtilityLayer(
        **found.model_dump(),
        hits=hits.build(conn, team, window, map_name),
        cells_any=any_cells(conn, map_name, window).get((team, window, map_name), []),
        by_time=utility_stack.by_time(conn, team, window, map_name),
        smoke_by=utility_stack.smoke_by(conn, team, window, map_name),
        combos=combos.build(conn, team, window, map_name),
        stacked=utility_stack.build(conn, team, window, map_name),
        stacked_rounds=utility_stack.stacked_rounds(conn, team, window, map_name),
    )


# Per ability, the casts the layer's cells draw: `AbilityRow.drawn` of /spots under the same key.
def drawn_casts(found: MapLayer) -> Counter[str]:
    drawn: Counter[str] = Counter()
    at = found.columns.index("ability")
    for r in found.rows:
        drawn[found.names["ability"][r[at]]] += r[-1]
    return drawn
