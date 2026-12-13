# A utility spot is a real caster position, in centimetres. Its share counts rounds with a cast
# within 3.5 m, out of rounds where its agent was played; the league uses the same denominator rule.


import copy
import heapq
import math
import statistics
from collections import Counter, defaultdict
from dataclasses import dataclass, field
from functools import lru_cache
from itertools import groupby
from operator import itemgetter
from typing import TYPE_CHECKING, NamedTuple
from typing import cast as typing_cast

from sqlalchemy import and_, func, select

from val_scout.core import minimaps
from val_scout.core.abilities import CLASSES, utility_class
from val_scout.core.evidence import Rate
from val_scout.core.floor import GRID, MIN_GAMES
from val_scout.core.minimaps import MINIMAPS
from val_scout.core.order import ranked
from val_scout.core.rules import SETUP_T, habit
from val_scout.core.windows import split_opponent
from val_scout.dao.build_schema import casts, loadouts, team_round
from val_scout.schemas.enums import Side, SpotHabit, Unit
from val_scout.schemas.maps import Frame
from val_scout.schemas.spots import AbilityRow, Spot, SpotsOut
from val_scout.services import rows
from val_scout.services.players import Pools, pools
from val_scout.services.reads import per_run

if TYPE_CHECKING:
    from collections.abc import Callable, Hashable, Iterable, Sequence

    from sqlalchemy import Connection

UTILITY_RADIUS = 350.0  # cm: casts this close to a spot's centre count for it
EVIDENCE = 40  # rounds listed behind a spot
TOP_SPOTS = 8  # spots kept per side and utility class
PEAK_CAP = 1200  # casts of one ability at most in the spot search (a 1200 x 1200 table)


type Xy = tuple[float, float]


# Non-maximum suppression selects real casts as centres; each needs `min_rounds` distinct rounds.
def peaks(xy: Sequence[Xy], rid: Sequence[Hashable], min_rounds: int) -> list[int]:
    return _select(neighbours(xy), rid, min_rounds)


def _select(near: list[list[int]], rid: Sequence[Hashable], min_rounds: int) -> list[int]:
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


# Radius-sized squares limit neighbour searches to the surrounding nine squares.
def neighbours(xy: Sequence[Xy]) -> list[list[int]]:
    squares: dict[tuple[int, int], list[tuple[int, float, float]]] = defaultdict(list)
    for j, (x, y) in enumerate(xy):
        squares[math.floor(x / UTILITY_RADIUS), math.floor(y / UTILITY_RADIUS)].append((j, x, y))
    r2 = UTILITY_RADIUS * UTILITY_RADIUS
    out = []
    for hx, hy in xy:
        sx, sy = math.floor(hx / UTILITY_RADIUS), math.floor(hy / UTILITY_RADIUS)
        # `close`, inlined: this loop runs once per cast pair
        out.append(
            sorted(
                j
                for dx in (-1, 0, 1)
                for dy in (-1, 0, 1)
                for j, x, y in squares.get((sx + dx, sy + dy), ())
                if (x - hx) * (x - hx) + (y - hy) * (y - hy) < r2
            )
        )
    return out


def close(a: Xy, b: Xy, radius: float) -> bool:
    return (a[0] - b[0]) * (a[0] - b[0]) + (a[1] - b[1]) * (a[1] - b[1]) < radius * radius


def is_near(x: float | None, y: float | None, spot: Xy, radius: float) -> bool:
    return x is not None and y is not None and close((x, y), spot, radius)


# Team and league hits use the same ability and radius rule, counted once per round; spots sit in
# radius-sized squares, so each cast is checked against the nine squares around it only.
def spot_hits(
    found: Iterable[Cast], spots: list[tuple[str, float, float]], radius: float
) -> set[tuple[int, str, int, str]]:
    squares: dict[tuple[str | None, int, int], list[tuple[int, float, float]]] = defaultdict(list)
    for i, (ability, x, y) in enumerate(spots):
        squares[ability, math.floor(x / radius), math.floor(y / radius)].append((i, x, y))
    r2 = radius * radius
    out = set()
    for c in found:
        if c.x is None or c.y is None:
            continue
        sx, sy = math.floor(c.x / radius), math.floor(c.y / radius)
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for i, x, y in squares.get((c.ability, sx + dx, sy + dy), ()):
                    if (c.x - x) * (c.x - x) + (c.y - y) * (c.y - y) < r2:
                        out.add((i, c.game_id, c.round, c.team_id))
    return out


type SideIndex = dict[tuple[str, int, int], list[tuple[str, str, int, float, float]]]
MAX_INDEXES = 64
_indexes: dict[tuple[int, str], tuple[object, object]] = {}


# A derived index is kept while its source list lives (compared by identity), so every team of a
# window shares it.
def _memo[T](source: object, tag: str, build: Callable[[], T]) -> T:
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
        index: SideIndex = defaultdict(list)
        for c in found:
            if c.side == side and c.ability is not None and c.x is not None and c.y is not None:
                sq = (c.ability, math.floor(c.x / UTILITY_RADIUS), math.floor(c.y / UTILITY_RADIUS))
                index[sq].append((c.team_id, c.game_id, c.round, c.x, c.y))
        return index

    return _memo(found, f"side:{side}", build)


def casts_by_team(found: list[Cast]) -> dict[str, list[Cast]]:
    def build() -> dict[str, list[Cast]]:
        out: dict[str, list[Cast]] = defaultdict(list)
        for c in found:
            out[c.team_id].append(c)
        return out

    return _memo(found, "team", build)


def played_index(base: list[Base], side: str) -> dict[str, AgentRounds]:
    return _memo(base, f"played:{side}", lambda: played_by_agent(base, side))


# The same hits as `spot_hits` over every other team's casts on the indexed side; the index
# squares must be `radius` wide.
def league_hits(
    index: SideIndex, team: str, spots: list[tuple[str, float, float]], radius: float
) -> set[tuple[int, str, int, str]]:
    r2 = radius * radius
    out = set()
    for i, (ability, x, y) in enumerate(spots):
        sx, sy = math.floor(x / radius), math.floor(y / radius)
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for cast_team, game, rnd, cx, cy in index.get((ability, sx + dx, sy + dy), ()):
                    if cast_team != team and (cx - x) * (cx - x) + (cy - y) * (cy - y) < r2:
                        out.add((i, game, rnd, cast_team))
    return out


# A spot uses the agent that cast its ability most often near the centre.
def candidates(found: Iterable[Cast], min_rounds: int = 3) -> list[dict]:
    def key(v: object) -> tuple[bool, object]:
        return v is None, v

    ordered = sorted(
        (
            (c.ability, c.game_id, c.round, c.t, c.player_id, c.x, c.y, c.agent)
            for c in found
            if c.x is not None and c.y is not None and c.agent is not None and c.ability is not None
        ),
        key=lambda r: (r[0], r[1], r[2], key(r[3]), key(r[4]), r[5], r[6]),
    )
    out = []
    for ability, group in groupby(ordered, key=itemgetter(0)):
        run = list(group)
        # shortcut: thins an ability to `PEAK_CAP` casts (n^2 step); raise it if spots look thin
        run = run[:: -(-len(run) // PEAK_CAP)]
        pts = [(r[5], r[6]) for r in run]
        near = neighbours(pts)  # each cast's casts within the radius, itself included
        for best in _select(near, [(r[1], r[2]) for r in run], min_rounds):
            counts = Counter(run[j][7] for j in near[best])
            # ties go to the first name in name order
            agent = min(counts, key=lambda a: (-counts[a], a))
            out.append({"ability": ability, "agent": agent, "x": pts[best][0], "y": pts[best][1]})
    return out


type RoundKey = tuple[str, int, str]  # game, round, team


# What `shares` reads of one agent's played rounds.
class Rounds:
    def __init__(self, counts: Counter[RoundKey]) -> None:
        self.counts = counts
        self.total = counts.total()
        self.games = len({(g, t) for g, _, t in counts})

    def count(self, key: RoundKey) -> int:
        return self.counts.get(key, 0)

    # each key once per time it was played
    def hits(self, keys: Iterable[RoundKey]) -> list[RoundKey]:
        return _repeated(keys, self.counts.get)


# One agent's rounds on a side over every team; a team's own rounds, or every other team's, are
# read from it without copying (the games of a team are the distinct maps it played).
@dataclass(slots=True)
class AgentRounds:
    counts: Counter[RoundKey] = field(default_factory=Counter)
    total: Counter[str] = field(default_factory=Counter)
    games: dict[str, set[str]] = field(default_factory=lambda: defaultdict(set))

    def add(self, key: RoundKey) -> None:
        self.counts[key] += 1
        self.total[key[2]] += 1
        self.games[key[2]].add(key[0])


class TeamRounds:
    def __init__(self, found: AgentRounds, team: str, *, own: bool) -> None:
        self.found, self.team, self.own = found, team, own
        mine = found.total[team]
        mine_games = len(found.games.get(team, ()))
        self.total = mine if own else found.total.total() - mine
        self.games = mine_games if own else sum(map(len, found.games.values())) - mine_games

    def count(self, key: RoundKey) -> int:
        return self.found.counts.get(key, 0) if (key[2] == self.team) == self.own else 0

    def hits(self, keys: Iterable[RoundKey]) -> list[RoundKey]:
        team, own = self.team, self.own
        return _repeated((k for k in keys if (k[2] == team) == own), self.found.counts.get)


# `count`'s repeats for many keys without a call per key: this runs once per spot hit
def _repeated(keys: Iterable[RoundKey], count: Callable[[RoundKey, int], int]) -> list[RoundKey]:
    out: list[RoundKey] = []
    for key in keys:
        if n := count(key, 0):
            out += [key] * n
    return out


def played_by_agent(base: Iterable[Base], side: str) -> dict[str, AgentRounds]:
    out: dict[str, AgentRounds] = defaultdict(AgentRounds)
    for b in base:
        if b.side == side:
            out[b.agent].add((b.game_id, b.round, b.team_id))
    return out


# Hits outside the agent's played rounds do not count for either team or league; each spot walks
# its own hits, not the agent's whole base.
def shares(
    agents: list[str], hits: set[tuple[int, str, int, str]], base: Iterable[Base]
) -> list[dict]:
    played: dict[str, Counter[RoundKey]] = defaultdict(Counter)
    for b in base:
        played[b.agent][b.game_id, b.round, b.team_id] += 1
    return shares_of(agents, hits, [Rounds(played.get(a, Counter())) for a in agents])


def shares_of(
    agents: list[str], hits: set[tuple[int, str, int, str]], rounds: Sequence[Rounds | TeamRounds]
) -> list[dict]:
    by_spot: dict[int, list[RoundKey]] = defaultdict(list)
    for idx, game, rnd, team in hits:
        by_spot[idx].append((game, rnd, team))
    out = []
    for idx in range(len(agents)):
        played = rounds[idx]
        hit = played.hits(by_spot.get(idx, ()))
        out.append(
            {
                "rounds": {"x": len(hit), "n": played.total, "unit": "rounds"},
                "games": {
                    "x": len({(g, t) for g, _, t in hit}),
                    "n": played.games,
                    "unit": "maps",
                },
                "evidence": heapq.nsmallest(EVIDENCE, ((g, r) for g, r, _ in hit)),
            }
        )
    return out


def describe(found: Iterable[Cast], spots: list[tuple[str, float, float]]) -> list[dict]:
    by_ability: dict[str | None, list[Cast]] = defaultdict(list)
    for c in found:
        if c.x is not None and c.y is not None:
            by_ability[c.ability].append(c)
    r2 = UTILITY_RADIUS * UTILITY_RADIUS
    out = []
    for ability, x, y in spots:
        # `is_near`, inlined: this runs once per cast and spot
        here = [
            c
            for c in by_ability.get(ability, ())
            if (c.x - x) * (c.x - x) + (c.y - y) * (c.y - y) < r2  # ty: ignore[unsupported-operator]
        ]
        live = [c for c in here if c.t is not None and c.t >= 0]
        times = [c.t for c in here if c.t is not None and c.t >= 0]
        out.append(
            {
                "uses": len(here),
                "buy_phase": sum(c.t is not None and c.t < 0 for c in here),
                "median_t": statistics.median(times) if times else None,
                "timed": len(live),
                "timed_maps": len({c.game_id for c in live}),
                "players": ranked(Counter(c.player for c in here if c.player is not None), 3),
                "side": next(
                    iter(ranked(Counter(c.side for c in here if c.side is not None), 1)), ("",)
                )[0],
                "early": {
                    "x": sum(c.t is not None and c.t < SETUP_T for c in here),
                    "n": len(here),
                    "unit": "casts",
                },
            }
        )
    return out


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


class Base(NamedTuple):
    agent: str
    game_id: str
    round: int
    team_id: str
    side: str | None


# Read once per window and map during export.
class Place(NamedTuple):
    casts: list[Cast]
    base: list[Base]  # the rounds each agent was played
    rounds: dict[str, int]  # each team's rounds


# One map's casts, agent rounds and team rounds for every window at once: three reads per map
# instead of three per window and map. The export walks map by map, so one map is held at a time.
@per_run
@lru_cache(maxsize=1)
def map_places(conn: Connection, map_name: str) -> dict[str, Place]:
    k, c, lo, tr = rows.kept(conn), casts.c, loadouts.c, team_round.c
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
    handles = rows.handles(conn)
    found: dict[str, list[Cast]] = defaultdict(list)
    for window, *r in conn.execute(query):
        found[window].append(Cast(*r[:-2], handles.get(r[4]), utility_class(r[6], r[-2]), r[-1]))
    query = (
        select(k.c.window, lo.agent, lo.game_id, lo.round, lo.team_id, lo.side)
        .distinct()
        .join_from(loadouts, k, and_(lo.game_id == k.c.game_id, lo.team_id == k.c.team_id))
        .where(k.c.map == map_name, lo.agent.is_not(None))
    )
    base: dict[str, list[Base]] = defaultdict(list)
    for window, *r in conn.execute(query):
        base[window].append(Base(*r))
    query = (
        select(k.c.window, k.c.team_id, func.count())
        .join_from(team_round, k, and_(tr.game_id == k.c.game_id, tr.team_id == k.c.team_id))
        .where(k.c.map == map_name)
        .group_by(k.c.window, k.c.team_id)
    )
    rounds: dict[str, dict[str, int]] = defaultdict(dict)
    for window, team, n in conn.execute(query):
        rounds[window][team] = n
    return {
        w: Place(found.get(w, []), base.get(w, []), rounds.get(w, {}))
        for w in {*found, *base, *rounds}
    }


def place(conn: Connection, window: str, map_name: str) -> Place:
    return map_places(conn, map_name).get(window, Place([], [], {}))


# A team's casts (named as the players answer allows) and the class of each of its abilities.
class Own(NamedTuple):
    casts: list[Cast]
    cls: dict[str, str]
    league: Place | None = None  # the window the league is read in, when not the team's own


# The real cast centre, in centimetres, is used for export counters and never stored.
def side_spots(
    p: Place, team: str, side: Side, map_name: str, own: Own
) -> list[tuple[Spot, tuple[float, float]]]:
    cls = own.cls
    mine = [c for c in own.casts if c.side == side]
    found = candidates(mine)
    if not found:
        return []
    at = [(c["ability"], c["x"], c["y"]) for c in found]
    agents = [c["agent"] for c in found]
    played = played_index(p.base, side)
    none = AgentRounds()
    team_shares = shares_of(
        agents,
        spot_hits(mine, at, UTILITY_RADIUS),
        [TeamRounds(played.get(a, none), team, own=True) for a in agents],
    )
    order = sorted(
        (i for i, t in enumerate(team_shares) if t["rounds"]["x"] and t["games"]["x"] >= MIN_GAMES),
        key=lambda i: (-team_shares[i]["rounds"]["x"], *at[i]),
    )
    top = sorted(
        {i for k in CLASSES for i in [j for j in order if cls[at[j][0]] == k][:TOP_SPOTS]},
        key=order.index,
    )
    lp = own.league or p
    league_played = played_index(lp.base, side)
    league = shares_of(
        [agents[j] for j in top],
        league_hits(side_index(lp.casts, side), team, [at[j] for j in top], UTILITY_RADIUS),
        [TeamRounds(league_played.get(agents[j], none), team, own=False) for j in top],
    )
    seen = describe(mine, [at[j] for j in top])
    out = []
    for i, j in enumerate(top):
        games, early = team_shares[j]["games"], seen[i]["early"]
        r, lg = team_shares[j]["rounds"], league[i]["rounds"]
        gap = round(100 * r["x"] / max(r["n"], 1) - 100 * lg["x"] / max(lg["n"], 1))
        # no league sample on the agent: nothing to be above, so never "theirs"
        kind = habit(games["x"], games["n"], gap, setup=2 * early["x"] > early["n"])
        spot = Spot(
            cell=minimaps.cell_of(map_name, at[j][1], at[j][2]),
            side=side,
            ability=at[j][0],
            agent=agents[j],
            rounds=Rate(**r),
            league=Rate(**lg),
            maps=Rate(**games),
            early=Rate(**early),
            habit=kind if lg["n"] else SpotHabit.seen,
            players=[name for name, _ in seen[i]["players"]],
            median_t=seen[i]["median_t"] if seen[i]["timed_maps"] >= MIN_GAMES else None,
            timed=Rate(x=seen[i]["timed"], n=seen[i]["uses"], unit=Unit.casts),
        )
        out.append((spot, (at[j][1], at[j][2])))
    return out


def _abilities(mine: list[Cast], rounds: int) -> list[AbilityRow]:
    groups: dict[tuple[str, str | None], list[Cast]] = defaultdict(list)
    for c in mine:
        if c.ability is not None:
            groups[c.ability, c.agent].append(c)
    out = []
    for (ability, agent), found in groups.items():
        live = [c for c in found if c.t is not None and c.t >= 0]
        times = [c.t for c in found if c.t is not None and c.t >= 0]
        players = Counter(c.player for c in found if c.player is not None)
        out.append(
            AbilityRow(
                ability=ability,
                agent=agent or "",
                cls=max(c.cls for c in found),  # "ultimate" sorts after the other classes
                uses=Rate(x=len(found), n=len(mine), unit=Unit.casts),
                rounds=Rate(
                    x=len({(c.game_id, c.round) for c in found if c.decided}),
                    n=rounds,
                    unit=Unit.rounds,
                ),
                buy_phase=Rate(
                    x=sum(c.t is not None and c.t < 0 for c in found),
                    n=len(found),
                    unit=Unit.casts,
                ),
                median_t=(
                    statistics.median(times)
                    if len({c.game_id for c in live}) >= MIN_GAMES
                    else None
                ),
                timed=Rate(x=len(live), n=len(found), unit=Unit.casts),
                # the most used handle; ties go to the first name
                top_player=min(players, key=lambda p: (-players[p], p), default=None),
            )
        )
    return sorted(out, key=lambda a: (CLASSES.index(a.cls), -a.uses.x, a.ability, a.agent))


type Located = tuple[list[AbilityRow], list[tuple[Spot, tuple[float, float]]]] | None


# Kept until export clears it, so spots and counters cluster only once; the export's workers
# send theirs back to be added (`seed`).
class LocatedCache:
    def __init__(self, compute: Callable[[Connection, str, str, str], Located]) -> None:
        self.compute = compute
        self.found: dict[tuple[Connection, str, str, str], Located] = {}

    def __call__(self, conn: Connection, team: str, window: str, map_name: str) -> Located:
        key = (conn, team, window, map_name)
        if key not in self.found:
            self.found[key] = self.compute(conn, team, window, map_name)
        return self.found[key]

    def seed(self, conn: Connection, found: dict[tuple[str, str, str], Located]) -> None:
        self.found.update({(conn, *key): value for key, value in found.items()})

    def cache_clear(self) -> None:
        self.found.clear()


def _located(conn: Connection, team: str, window: str, map_name: str) -> Located:
    if map_name not in MINIMAPS:
        return None
    p = place(conn, window, map_name)
    # against one opponent the league is still every other team in the base window
    base = split_opponent(window)[0]
    league_place = place(conn, rows.league_window(conn, team, base), map_name)
    # a handle is named only for a player on the players answer: the same `MIN_GAMES` maps floor
    named = pools(conn).get((team, window, ""), Pools()).maps
    allowed = {h for pid, h in rows.handles(conn).items() if pid in named}
    # only the team's own casts name a player; the league's are counted by position alone
    mine = [
        copy.replace(c, player=c.player if c.player in allowed else None)
        for c in casts_by_team(p.casts).get(team, [])
    ]
    table = _abilities([c for c in mine if c.ability is not None], p.rounds.get(team, 0))
    cls: dict[str, str] = {}
    for c in mine:
        if c.ability is not None:
            cls[c.ability] = max(cls.get(c.ability, c.cls), c.cls)
    own = Own(mine, cls, league_place)
    sides = (Side.attacker, Side.defender)
    return table, [found for side in sides for found in side_spots(p, team, side, map_name, own)]


located = per_run(LocatedCache(_located))


def build(conn: Connection, team: str, window: str, map_name: str) -> SpotsOut | None:
    found = located(conn, team, window, map_name)
    if found is None:
        return None
    table, spots = found
    return SpotsOut(
        grid=GRID,
        frame=Frame(image=minimaps.frame_image(map_name), grid=GRID),
        spots=sorted(
            (spot for spot, _ in spots),
            key=lambda s: (-s.rounds.x, s.side, s.cell, s.ability, s.agent),
        ),
        abilities=table,
    )
