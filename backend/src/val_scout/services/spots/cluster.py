import math
from array import array
from bisect import bisect_left, bisect_right
from collections import Counter, defaultdict
from operator import attrgetter
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.map.points import Point

if TYPE_CHECKING:
    from collections.abc import Hashable, Iterable, Iterator, Sequence

    from val_scout.core.fights.aim import Vec

UTILITY_RADIUS = 350.0
PEAK_CAP = 1200
MIN_ROUNDS = 3
HALF = ((0, 1), (1, -1), (1, 0), (1, 1))
NO_VIEW = (math.nan, math.nan, math.nan)


class Cast(NamedTuple):
    team: str
    game: int
    round: int
    t: float
    player: int
    side: str
    ability: str
    x: float
    y: float
    agent: str | None
    cls: str
    view: Vec | None = None


class Base(NamedTuple):
    agent: str
    game: int
    round: int
    team: str
    side: str


class AbilityPoint(NamedTuple):
    ability: str
    x: float
    y: float


class Candidate(NamedTuple):
    at: AbilityPoint
    agent: str


type RoundKey = tuple[int, int, str]
type Hits = dict[int, set[RoundKey]]


def select_peaks(
    near: list[list[int]], rounds: Sequence[Hashable], min_rounds: int = MIN_ROUNDS
) -> list[int]:
    taken = [False] * len(near)
    out = []
    for i in sorted(range(len(near)), key=lambda idx: -len(near[idx])):
        if len(near[i]) < min_rounds:
            break
        if not taken[i] and len({rounds[j] for j in near[i]}) >= min_rounds:
            out.append(i)
            for j in near[i]:
                taken[j] = True
    return out


def neighbours(points: Sequence[Point]) -> list[list[int]]:
    squares: dict[tuple[int, int], list[tuple[int, float, float]]] = defaultdict(list)
    for j, (x, y) in enumerate(points):
        squares[math.floor(x / UTILITY_RADIUS), math.floor(y / UTILITY_RADIUS)].append((j, x, y))
    limit = UTILITY_RADIUS * UTILITY_RADIUS
    out: list[list[int]] = [[j] for j in range(len(points))]
    for (sx, sy), here in squares.items():
        around = [p for dx, dy in HALF for p in squares.get((sx + dx, sy + dy), ())]
        for n, (i, hx, hy) in enumerate(here):
            for j, x, y in (*here[n + 1 :], *around):
                if (x - hx) * (x - hx) + (y - hy) * (y - hy) < limit:
                    out[i].append(j)
                    out[j].append(i)
    for near in out:
        near.sort()
    return out


class Placed:
    __slots__ = ("keys", "views", "xs", "ys")

    def __init__(self, found: list[Cast]) -> None:
        found.sort(key=attrgetter("x"))
        self.xs = array("d", [c.x for c in found])
        self.ys = array("d", [c.y for c in found])
        self.keys: list[RoundKey] = [(c.game, c.round, c.team) for c in found]
        self.views = array("f", [value for c in found for value in c.view or NO_VIEW])

    def near(self, x: float, y: float, radius: float = UTILITY_RADIUS) -> Iterator[int]:
        limit, xs, ys = radius * radius, self.xs, self.ys
        for i in range(bisect_left(xs, x - radius), bisect_right(xs, x + radius)):
            if (xs[i] - x) * (xs[i] - x) + (ys[i] - y) * (ys[i] - y) < limit:
                yield i

    def view(self, i: int) -> Vec | None:
        x, y, z = self.views[3 * i : 3 * i + 3]
        return None if math.isnan(x) else (x, y, z)


type SideIndex = dict[str, Placed]


def cast_index(found: Iterable[Cast]) -> SideIndex:
    by_ability: dict[str, list[Cast]] = defaultdict(list)
    for c in found:
        if c.x == c.x:
            by_ability[c.ability].append(c)
    return {ability: Placed(casts) for ability, casts in by_ability.items()}


def side_index(found: Iterable[Cast], side: str) -> SideIndex:
    return cast_index(c for c in found if c.side == side)


def casts_by_team(found: Iterable[Cast]) -> dict[str, list[Cast]]:
    out: dict[str, list[Cast]] = defaultdict(list)
    for c in found:
        out[c.team].append(c)
    return out


def _hits(index: SideIndex, spots: Iterable[AbilityPoint], *, but: str | None = None) -> Hits:
    out: Hits = {}
    for i, (ability, x, y) in enumerate(spots):
        placed = index.get(ability)
        keys = {placed.keys[j] for j in placed.near(x, y)} if placed else set()
        out[i] = {key for key in keys if key[2] != but}
    return out


def spot_hits(found: Iterable[Cast], spots: Sequence[AbilityPoint]) -> Hits:
    return _hits(cast_index(found), spots)


def league_hits_by_spot(index: SideIndex, team: str, spots: Sequence[AbilityPoint]) -> Hits:
    return _hits(index, spots, but=team)


def candidates(found: Iterable[Cast], min_rounds: int = MIN_ROUNDS) -> list[Candidate]:
    by_ability: dict[str, list[Cast]] = defaultdict(list)
    for c in found:
        if c.x == c.x and c.agent:
            by_ability[c.ability].append(c)
    out = []
    for ability, run in sorted(by_ability.items()):
        run.sort(key=attrgetter("game", "round", "t", "player", "x", "y"))
        thinned = run[:: -(-len(run) // PEAK_CAP)]
        near = neighbours([Point(c.x, c.y) for c in thinned])
        for best in select_peaks(near, [(c.game, c.round) for c in thinned], min_rounds):
            agents = Counter(thinned[j].agent or "" for j in near[best])
            agent = min(agents, key=lambda a, n=agents: (-n[a], a))
            out.append(Candidate(AbilityPoint(ability, thinned[best].x, thinned[best].y), agent))
    return out
