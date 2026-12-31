import math
from collections import Counter
from statistics import median
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.map.floor import inside
from val_scout.core.map.minimaps import place
from val_scout.core.map.points import Point
from val_scout.core.rules import FORWARD, SIDES, SPAWN_T
from val_scout.dao.reads.events import casts, spike_acts
from val_scout.dao.reads.games import games
from val_scout.dao.store import kept

if TYPE_CHECKING:
    from val_scout.dao.store import Store

THREE_SITES = frozenset({"haven", "lotus"})
CELL = 500.0
SITE_GAP = 2000.0
PLANTS_PER_SITE = 5


def _seeds(points: list[Point], k: int) -> list[Point]:
    dense = Counter((math.floor(x / CELL), math.floor(y / CELL)) for x, y in points)
    seeds: list[Point] = []
    for (i, j), _ in sorted(dense.items(), key=lambda kv: (-kv[1], *kv[0])):
        at = Point((i + 0.5) * CELL, (j + 0.5) * CELL)
        if len(seeds) < k and all(math.dist(at, seed) >= SITE_GAP for seed in seeds):
            seeds.append(at)
    return seeds


def sites(points: list[Point], k: int, steps: int = 50) -> list[Point]:
    centres = _seeds(points, k)
    for _ in range(steps):
        nearest: list[list[Point]] = [[] for _ in centres]
        for point in points:
            distances = [math.dist(point, centre) for centre in centres]
            nearest[distances.index(min(distances))].append(point)
        moved = [
            Point(
                math.fsum(x for x, _ in mine) / len(mine), math.fsum(y for _, y in mine) / len(mine)
            )
            if mine
            else old
            for old, mine in zip(centres, nearest, strict=True)
        ]
        if moved == centres:
            break
        centres = moved
    return centres


class Axis(NamedTuple):
    start: Point
    along: Point
    length: float
    sites: list[tuple[Point, float]]

    def progress(self, at: Point) -> float:
        x, y = at.x - self.start.x, at.y - self.start.y
        return (x * self.along.x + y * self.along.y) / self.length

    def forward(self, at: Point) -> bool:
        _, site = min(self.sites, key=lambda s: math.dist(s[0], at))
        return self.progress(at) - site > FORWARD


def spawns(store: Store, map_name: str) -> dict[str, Point]:
    seen: dict[str, list[Point]] = {side: [] for side in SIDES}
    for found in casts(store, map_name).values():
        for c in found:
            if SPAWN_T < c.t < 0 and c.u == c.u:
                seen[c.side].append(place(map_name, c.u, c.v))
    return {
        side: Point(median(x for x, _ in found), median(y for _, y in found))
        for side, found in seen.items()
        if found
    }


def plant_sites(store: Store, map_name: str) -> list[Point]:
    points = [
        place(map_name, act.u, act.v)
        for g in games(store)
        if g.map == map_name
        for act in spike_acts(store).get(g.game, ())
        if act.action == "planted" and inside(act.u, act.v)
    ]
    k = 3 if map_name in THREE_SITES else 2
    return sites(points, k) if len(points) >= k * PLANTS_PER_SITE else []


@kept
def axis(store: Store, map_name: str) -> Axis | None:
    spawned, planted = spawns(store, map_name), plant_sites(store, map_name)
    if not planted or len(spawned) < len(SIDES):
        return None
    start, end = spawned["defender"], spawned["attacker"]
    along = Point(end.x - start.x, end.y - start.y)
    found = Axis(start, along, max(along.x**2 + along.y**2, 1.0), [])
    return found._replace(sites=[(site, found.progress(site)) for site in planted])
