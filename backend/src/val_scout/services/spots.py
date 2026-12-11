# A utility spot is a real caster position, in centimetres. Its share counts rounds with a cast
# within 3.5 m, out of rounds where its agent was played; the league uses the same denominator rule.


import copy
import math
import statistics
from collections import Counter, defaultdict
from functools import cache, lru_cache
from itertools import groupby
from operator import itemgetter
from typing import TYPE_CHECKING, NamedTuple

from sqlalchemy import and_, func, select

from val_scout.core import minimaps
from val_scout.core.abilities import CLASSES, utility_class
from val_scout.core.evidence import Rate
from val_scout.core.floor import GRID, MIN_GAMES
from val_scout.core.minimaps import MINIMAPS
from val_scout.core.order import ranked
from val_scout.core.rules import SETUP_T, habit
from val_scout.dao.build_schema import casts, loadouts, team_round
from val_scout.schemas.enums import Side, SpotHabit, Unit
from val_scout.schemas.maps import Frame
from val_scout.schemas.spots import AbilityRow, Spot, SpotsOut
from val_scout.services import rows
from val_scout.services.players import Pools, pools

if TYPE_CHECKING:
    from collections.abc import Hashable, Iterable, Sequence

    from sqlalchemy import Connection

UTILITY_RADIUS = 350.0  # cm: casts this close to a spot's centre count for it
EVIDENCE = 40  # rounds listed behind a spot
TOP_SPOTS = 8  # spots kept per side and utility class
PEAK_CAP = 1200  # casts of one ability at most in the spot search (a 1200 x 1200 table)


type Xy = tuple[float, float]


# Non-maximum suppression selects real casts as centres; each needs `min_rounds` distinct rounds.
def peaks(xy: Sequence[Xy], rid: Sequence[Hashable], min_rounds: int) -> list[int]:
    near = neighbours(xy)
    taken = [False] * len(xy)
    out = []
    for i in sorted(range(len(xy)), key=lambda idx: -len(near[idx])):  # ties: the first cast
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
    squares: dict[tuple[int, int], list[int]] = defaultdict(list)
    for j, (x, y) in enumerate(xy):
        squares[math.floor(x / UTILITY_RADIUS), math.floor(y / UTILITY_RADIUS)].append(j)
    out = []
    for here in xy:
        sx, sy = math.floor(here[0] / UTILITY_RADIUS), math.floor(here[1] / UTILITY_RADIUS)
        around = (
            j for dx in (-1, 0, 1) for dy in (-1, 0, 1) for j in squares.get((sx + dx, sy + dy), ())
        )
        out.append(sorted(j for j in around if close(xy[j], here, UTILITY_RADIUS)))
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
_indexes: dict[tuple[int, str], tuple[list[Cast], SideIndex]] = {}


# One window's casts on one side in radius-sized squares by ability, built once and shared by
# every team of the window, so each team's league count walks only the squares around its spots.
def side_index(found: list[Cast], side: str) -> SideIndex:
    key = (id(found), side)
    if (hit := _indexes.get(key)) is not None and hit[0] is found:
        return hit[1]
    if len(_indexes) > MAX_INDEXES:  # windows of the maps already done
        _indexes.clear()
    index: SideIndex = defaultdict(list)
    for c in found:
        if c.side == side and c.ability is not None and c.x is not None and c.y is not None:
            sq = (c.ability, math.floor(c.x / UTILITY_RADIUS), math.floor(c.y / UTILITY_RADIUS))
            index[sq].append((c.team_id, c.game_id, c.round, c.x, c.y))
    _indexes[key] = (found, index)
    return index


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
        for best in peaks(pts, [(r[1], r[2]) for r in run], min_rounds):
            counts = Counter(
                r[7] for r, at in zip(run, pts, strict=True) if close(at, pts[best], UTILITY_RADIUS)
            )
            # ties go to the first name in name order
            agent = min(counts, key=lambda a: (-counts[a], a))
            out.append({"ability": ability, "agent": agent, "x": pts[best][0], "y": pts[best][1]})
    return out


# Hits outside the agent's played rounds do not count for either team or league; each spot walks
# its own hits, not the agent's whole base.
def shares(
    agents: list[str], hits: set[tuple[int, str, int, str]], base: Iterable[Base]
) -> list[dict]:
    played: dict[str, Counter[tuple[str, int, str]]] = defaultdict(Counter)
    for b in base:
        played[b.agent][b.game_id, b.round, b.team_id] += 1
    by_spot: dict[int, list[tuple[str, int, str]]] = defaultdict(list)
    for idx, game, rnd, team in hits:
        by_spot[idx].append((game, rnd, team))
    out = []
    for idx, agent in enumerate(agents):
        rounds = played.get(agent, Counter())
        hit = [r for r in by_spot.get(idx, ()) for _ in range(rounds.get(r, 0))]
        out.append(
            {
                "rounds": {"x": len(hit), "n": rounds.total(), "unit": "rounds"},
                "games": {
                    "x": len({(g, t) for g, _, t in hit}),
                    "n": len({(g, t) for g, _, t in rounds}),
                    "unit": "maps",
                },
                "evidence": sorted((g, r) for g, r, _ in hit)[:EVIDENCE],
            }
        )
    return out


def describe(found: Iterable[Cast], spots: list[tuple[str, float, float]]) -> list[dict]:
    mine = list(found)
    out = []
    for ability, x, y in spots:
        here = [
            c for c in mine if c.ability == ability and is_near(c.x, c.y, (x, y), UTILITY_RADIUS)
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
    unmasked: list[Cast] | None = None  # the read casts, shared by the window's teams


# One map's casts, agent rounds and team rounds for every window at once: three reads per map
# instead of three per window and map. The export walks map by map, so one map is held at a time.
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


# The real cast centre, in centimetres, is used for export counters and never stored.
def side_spots(
    p: Place, team: str, side: Side, map_name: str, cls: dict[str, str]
) -> list[tuple[Spot, tuple[float, float]]]:
    on_side = [c for c in p.casts if c.side == side]
    mine = [c for c in on_side if c.team_id == team]
    found = candidates(mine)
    if not found:
        return []
    at = [(c["ability"], c["x"], c["y"]) for c in found]
    agents = [c["agent"] for c in found]
    wanted = set(agents)
    base = [b for b in p.base if b.side == side and b.agent in wanted]
    team_shares = shares(
        agents,
        spot_hits(mine, at, UTILITY_RADIUS),
        [b for b in base if b.team_id == team],
    )
    order = sorted(
        (i for i, t in enumerate(team_shares) if t["rounds"]["x"] and t["games"]["x"] >= MIN_GAMES),
        key=lambda i: (-team_shares[i]["rounds"]["x"], *at[i]),
    )
    top = sorted(
        {i for k in CLASSES for i in [j for j in order if cls[at[j][0]] == k][:TOP_SPOTS]},
        key=order.index,
    )
    league = shares(
        [agents[j] for j in top],
        league_hits(
            side_index(p.unmasked or p.casts, side), team, [at[j] for j in top], UTILITY_RADIUS
        ),
        [b for b in base if b.team_id != team],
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


# Cached until export clears it, so spots and counters cluster only once.
@cache
def located(
    conn: Connection, team: str, window: str, map_name: str
) -> tuple[list[AbilityRow], list[tuple[Spot, tuple[float, float]]]] | None:
    if map_name not in MINIMAPS:
        return None
    p = place(conn, window, map_name)
    # a handle is named only for a player on the players answer: the same `MIN_GAMES` maps floor
    named = pools(conn).get((team, window), Pools()).maps
    allowed = {h for pid, h in rows.handles(conn).items() if pid in named}
    # only the team's own casts name a player; the league's are counted by position alone
    shown = [
        copy.replace(c, player=c.player if c.player in allowed else None)
        if c.team_id == team
        else c
        for c in p.casts
    ]
    p = copy.replace(p, casts=shown, unmasked=p.casts)
    mine = [c for c in shown if c.team_id == team]
    table = _abilities([c for c in mine if c.ability is not None], p.rounds.get(team, 0))
    cls: dict[str, str] = {}
    for c in mine:
        if c.ability is not None:
            cls[c.ability] = max(cls.get(c.ability, c.cls), c.cls)
    sides = (Side.attacker, Side.defender)
    return table, [found for side in sides for found in side_spots(p, team, side, map_name, cls)]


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
