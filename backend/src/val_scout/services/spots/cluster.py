import math
from collections import Counter, defaultdict
from typing import TYPE_CHECKING, NamedTuple
from typing import cast as typing_cast

from val_scout.core.points import Point

if TYPE_CHECKING:
    from collections.abc import Callable, Hashable, Iterable, Sequence

    from val_scout.core.aim import Vec

UTILITY_RADIUS = 350.0  # cm: casts this close to a spot's centre count for it
PEAK_CAP = 1200  # casts of one ability at most in the spot search (a 1200 x 1200 table)


# `player` is the caster's handle.
class Cast(NamedTuple):
    team_id: str
    game_id: str
    round: int
    t: float | None
    player_id: str | None
    side: str | None
    ability: str | None
    x: float | None
    y: float | None
    agent: str | None
    player: str | None
    cls: str
    decided: bool = True
    view: Vec | None = None


class Indexed(NamedTuple):
    index: int
    x: float
    y: float


class AbilityPoint(NamedTuple):
    ability: str
    x: float
    y: float


class TeamCast(NamedTuple):
    team_id: str
    game_id: str
    round: int
    x: float
    y: float


class CastRow(NamedTuple):
    ability: str
    game_id: str
    round: int
    t: float | None
    player_id: str | None
    x: float
    y: float
    agent: str


class Base(NamedTuple):
    agent: str
    game_id: str
    round: int
    team_id: str
    side: str | None


# Non-maximum suppression selects real casts as centres; each needs `min_rounds` distinct rounds.
def select_peaks(near: list[list[int]], rid: Sequence[Hashable], min_rounds: int) -> list[int]:
    taken = [False] * len(near)
    out = []
    for i in sorted(range(len(near)), key=lambda idx: -len(near[idx])):  # ties: the first cast
        if len(near[i]) < min_rounds:
            break  # fewer casts than rounds needed, and the rest score lower
        if taken[i]:
            continue
        if len({rid[j] for j in near[i]}) >= min_rounds:
            out.append(i)
            for j in near[i]:
                taken[j] = True
    return out


# Radius-sized squares limit neighbour searches to a square and half of its eight neighbours; each
# pair is measured once and added to both casts' lists.
HALF = ((0, 1), (1, -1), (1, 0), (1, 1))


def neighbours(xy: Sequence[Point]) -> list[list[int]]:
    squares: dict[tuple[int, int], list[Indexed]] = defaultdict(list)
    for j, (x, y) in enumerate(xy):
        squares[math.floor(x / UTILITY_RADIUS), math.floor(y / UTILITY_RADIUS)].append(
            Indexed(j, x, y)
        )
    r2 = UTILITY_RADIUS * UTILITY_RADIUS
    out: list[list[int]] = [[j] for j in range(len(xy))]
    for (sx, sy), here in squares.items():
        for n, (i, hx, hy) in enumerate(here):
            near = out[i]
            for j, x, y in here[n + 1 :]:
                if (x - hx) * (x - hx) + (y - hy) * (y - hy) < r2:
                    near.append(j)
                    out[j].append(i)
            for dx, dy in HALF:
                for j, x, y in squares.get((sx + dx, sy + dy), ()):
                    if (x - hx) * (x - hx) + (y - hy) * (y - hy) < r2:
                        near.append(j)
                        out[j].append(i)
    for near in out:
        near.sort()
    return out


def close(a: Point, b: Point, radius: float) -> bool:
    return (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y) < radius * radius


def is_near(x: float | None, y: float | None, spot: Point, radius: float) -> bool:
    return x is not None and y is not None and close(Point(x, y), spot, radius)


type RoundKey = tuple[str, int, str]  # game, round, team
type Hits = dict[int, set[RoundKey]]  # spot index -> the rounds with a cast near it


# Team and league hits use the same ability and radius rule, counted once per round; spots sit in
# radius-sized squares, so each cast is checked against the nine squares around it only.
def spot_hits_by_spot(found: Iterable[Cast], spots: list[AbilityPoint], radius: float) -> Hits:
    squares: dict[tuple[str | None, int, int], list[Indexed]] = defaultdict(list)
    for i, (ability, x, y) in enumerate(spots):
        squares[ability, math.floor(x / radius), math.floor(y / radius)].append(Indexed(i, x, y))
    r2 = radius * radius
    out: Hits = defaultdict(set)
    around: dict[tuple[str | None, int, int], list[Indexed]] = {}  # the nine squares, merged
    for c in found:
        if c.x is None or c.y is None:
            continue
        key = (c.ability, math.floor(c.x / radius), math.floor(c.y / radius))
        near = around.get(key)
        if near is None:
            ability, sx, sy = key
            near = around[key] = [
                s
                for dx in (-1, 0, 1)
                for dy in (-1, 0, 1)
                for s in squares.get((ability, sx + dx, sy + dy), ())
            ]
        cx, cy = c.x, c.y
        rkey = (c.game_id, c.round, c.team_id)
        for i, x, y in near:
            if (cx - x) * (cx - x) + (cy - y) * (cy - y) < r2:
                out[i].add(rkey)
    return out


def flat(hits: Hits) -> set[tuple[int, str, int, str]]:
    return {(i, game, rnd, team) for i, keys in hits.items() for game, rnd, team in keys}


def spot_hits(
    found: Iterable[Cast], spots: list[AbilityPoint], radius: float
) -> set[tuple[int, str, int, str]]:
    return flat(spot_hits_by_spot(found, spots, radius))


class SideIndex(defaultdict[tuple[str, int, int], list[TeamCast]]):
    def __init__(self) -> None:
        super().__init__(list)
        self.around: dict[
            tuple[str, int, int], list[TeamCast]
        ] = {}  # `league_hits`' merged squares


MAX_INDEXES = 64
_indexes: dict[tuple[int, str], tuple[object, object]] = {}


# A derived index is kept while its source list lives (compared by identity), so every team of a
# window shares it.
def memo[T](source: object, tag: str, build: Callable[[], T]) -> T:
    key = (id(source), tag)
    if (hit := _indexes.get(key)) is not None and hit[0] is source:
        return typing_cast("T", hit[1])
    if len(_indexes) > MAX_INDEXES:  # windows of the maps already done
        _indexes.clear()
    index = build()
    _indexes[key] = (source, index)
    return index


# One window's casts on one side in radius-sized squares by ability, built once and shared by
# every team of the window, so each team's league count walks only the squares around its spots.
def side_index(found: list[Cast], side: str) -> SideIndex:
    def build() -> SideIndex:
        index = SideIndex()
        for c in found:
            if c.side == side and c.ability is not None and c.x is not None and c.y is not None:
                sq = (c.ability, math.floor(c.x / UTILITY_RADIUS), math.floor(c.y / UTILITY_RADIUS))
                index[sq].append(TeamCast(c.team_id, c.game_id, c.round, c.x, c.y))
        return index

    return memo(found, f"side:{side}", build)


def casts_by_team(found: list[Cast]) -> dict[str, list[Cast]]:
    def build() -> dict[str, list[Cast]]:
        out: dict[str, list[Cast]] = defaultdict(list)
        for c in found:
            out[c.team_id].append(c)
        return out

    return memo(found, "team", build)


# The same hits as `spot_hits` over every other team's casts on the indexed side; the index
# squares must be `radius` wide. A square's nine-square list is merged once for every team asking.
def league_hits_by_spot(
    index: SideIndex, team: str, spots: list[AbilityPoint], radius: float
) -> Hits:
    r2 = radius * radius
    out: Hits = defaultdict(set)
    for i, (ability, x, y) in enumerate(spots):
        sx, sy = math.floor(x / radius), math.floor(y / radius)
        near = index.around.get((ability, sx, sy))
        if near is None:
            near = index.around[ability, sx, sy] = [
                c
                for dx in (-1, 0, 1)
                for dy in (-1, 0, 1)
                for c in index.get((ability, sx + dx, sy + dy), ())
            ]
        found = out[i]
        for cast_team, game, rnd, cx, cy in near:
            if cast_team != team and (cx - x) * (cx - x) + (cy - y) * (cy - y) < r2:
                found.add((game, rnd, cast_team))
    return out


def league_hits(
    index: SideIndex, team: str, spots: list[AbilityPoint], radius: float
) -> set[tuple[int, str, int, str]]:
    return flat(league_hits_by_spot(index, team, spots, radius))


# A spot uses the agent that cast its ability most often near the centre.
def candidates(found: Iterable[Cast], min_rounds: int = 3) -> list[dict]:
    # abilities apart, so each sort is small; a flat key is the nested `(v is None, v)` pairs
    # without the calls: a null is never compared with a number, since the flags differ first
    by_ability: dict[str, list[CastRow]] = defaultdict(list)
    for c in found:
        if c.x is not None and c.y is not None and c.agent is not None and c.ability is not None:
            by_ability[c.ability].append(
                CastRow(c.ability, c.game_id, c.round, c.t, c.player_id, c.x, c.y, c.agent)
            )
    out = []
    for ability in sorted(by_ability):
        run = by_ability[ability]
        run.sort(
            key=lambda r: (
                r.game_id,
                r.round,
                r.t is None,
                r.t,
                r.player_id is None,
                r.player_id,
                r.x,
                r.y,
            )
        )
        # shortcut: thins an ability to `PEAK_CAP` casts (n^2 step); raise it if spots look thin
        run = run[:: -(-len(run) // PEAK_CAP)]
        pts = [Point(r.x, r.y) for r in run]
        near = neighbours(pts)  # each cast's casts within the radius, itself included
        for best in select_peaks(near, [(r.game_id, r.round) for r in run], min_rounds):
            counts = Counter(run[j].agent for j in near[best])
            # ties go to the first name in name order
            agent = min(counts, key=lambda a: (-counts[a], a))
            out.append({"ability": ability, "agent": agent, "x": pts[best].x, "y": pts[best].y})
    return out
