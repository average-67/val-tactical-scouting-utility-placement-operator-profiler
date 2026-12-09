# Spots: places a team uses again and again, found by clustering positions.
#
# A utility spot is one ability cast again and again from one place (the caster's position, in
# centimetres): a real cast with many rounds of that ability cast within 3.5 m of it. Its share is
# counted in rounds, not uses: "34/56 rounds" means the ability was cast within 3.5 m of the spot
# in 34 of the 56 rounds where its agent was played; the league share counts the same way.


import math
import statistics
from collections import Counter, defaultdict
from functools import cache, lru_cache
from itertools import groupby
from operator import itemgetter
from typing import TYPE_CHECKING, NamedTuple

from sqlalchemy import and_, func, select

from val_scout.core.abilities import CLASSES, utility_class
from val_scout.core.evidence import Rate
from val_scout.core.floor import GRID, MIN_GAMES
from val_scout.core.order import ranked
from val_scout.core.rules import SETUP_T, habit
from val_scout.dao.build_schema import casts, loadouts, team_round
from val_scout.schemas.enums import Side, SpotHabit, Unit
from val_scout.schemas.spots import AbilityRow, Spot, SpotsOut
from val_scout.services import maps, rows
from val_scout.services.players import Pools, pools

if TYPE_CHECKING:
    from collections.abc import Hashable, Iterable, Sequence

    from sqlalchemy import Connection

UTILITY_RADIUS = 350.0  # cm: casts this close to a spot's centre count for it
EVIDENCE = 40  # rounds listed behind a spot
TOP_SPOTS = 8  # spots kept per side and utility class
PEAK_CAP = 1200  # casts of one ability at most in the spot search (a 1200 x 1200 table)


type Xy = tuple[float, float]


# Each cast is scored by the casts within the radius of it; the best is a centre, and a cast within
# the radius of a centre cannot be another (non-maximum suppression). A centre is always a real
# cast and needs casts in `min_rounds` rounds around it; `rid` numbers each cast's round.
def peaks(xy: Sequence[Xy], rid: Sequence[Hashable], min_rounds: int) -> list[int]:
    near = neighbours(xy)
    taken = [False] * len(xy)
    out = []
    for i in sorted(range(len(xy)), key=lambda i: -len(near[i])):  # ties: the first cast
        if len(near[i]) < min_rounds:
            break  # fewer casts than rounds needed, and the rest score lower
        if taken[i]:
            continue
        if len({rid[j] for j in near[i]}) >= min_rounds:
            out.append(i)
            for j in near[i]:
                taken[j] = True
    return out


# Each cast's casts within the radius (itself included), in index order: casts go in squares of the
# radius and a cast looks at the 9 squares around it.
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


# A spot is `(ability, x, y)`: a round counts when that ability was cast within `radius` of the
# point. The team's casts and the league's both go through here, so their shares count the same
# thing. Returns (spot index, game_id, round, team_id) of every round with a use.
def spot_hits(
    found: Iterable[Cast], spots: list[tuple[str, float, float]], radius: float
) -> set[tuple[int, str, int, str]]:
    by_ability: dict[str | None, list[tuple[int, float, float]]] = defaultdict(list)
    for i, (ability, x, y) in enumerate(spots):
        by_ability[ability].append((i, x, y))
    r2 = radius * radius
    out = set()
    for c in found:
        here = by_ability.get(c.ability)
        if here is None or c.x is None or c.y is None:
            continue
        for i, x, y in here:
            if (c.x - x) * (c.x - x) + (c.y - y) * (c.y - y) < r2:
                out.add((i, c.game_id, c.round, c.team_id))
    return out


# A spot holds one ability and the agent that cast it most there; casts are the caster's position.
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


# The one count behind both the team's and the league's figure. `agents` lists each spot's agent
# by index; `hits` holds (idx, game_id, round, team_id) of the rounds with a use; `base` holds
# the rounds where each agent was played. A hit outside `base` is not counted.
def shares(
    agents: list[str], hits: set[tuple[int, str, int, str]], base: Iterable[Base]
) -> list[dict]:
    by_agent: dict[str, list[tuple[str, int, str]]] = defaultdict(list)
    for b in base:
        by_agent[b.agent].append((b.game_id, b.round, b.team_id))
    out = []
    for idx, agent in enumerate(agents):
        played = by_agent.get(agent, [])
        hit = [r for r in played if (idx, *r) in hits]
        out.append(
            {
                "rounds": {"x": len(hit), "n": len(played), "unit": "rounds"},
                "games": {
                    "x": len({(g, t) for g, _, t in hit}),
                    "n": len({(g, t) for g, _, t in played}),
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


# One cast of the build database: its keys, the caster's handle (`player`), position, agent and
# utility class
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


# an agent played in a round
class Base(NamedTuple):
    agent: str
    game_id: str
    round: int
    team_id: str
    side: str | None


# B8 over the build database: every team's casts and agent rounds on one map in one window, read
# once while the export walks that window and map.
class Place(NamedTuple):
    casts: list[Cast]
    base: list[Base]  # the rounds each agent was played
    rounds: dict[str, int]  # each team's rounds


@lru_cache(maxsize=1)
def place(conn: Connection, window: str, map_name: str) -> Place:
    k, c, lo, tr = rows.kept(), casts.c, loadouts.c, team_round.c
    here = (k.c.window == window, k.c.map == map_name)
    cols = (c.game_id, c.round, c.t, c.player_id, c.side, c.ability, c.x, c.y, c.agent, c.slot)
    query = (
        select(k.c.team_id, *cols)
        .join_from(casts, k, and_(c.game_id == k.c.game_id, c.team_id == k.c.team_id))
        .where(*here)
        .order_by(c.game_id, c.round, c.t, c.player_id, c.ability, c.x, c.y)
    )
    handles = rows.handles(conn)
    found = [
        Cast(*r[:-1], handles.get(r[4]), utility_class(r[6], r[-1])) for r in conn.execute(query)
    ]
    query = (
        select(lo.agent, lo.game_id, lo.round, lo.team_id, lo.side)
        .distinct()
        .join_from(loadouts, k, and_(lo.game_id == k.c.game_id, lo.team_id == k.c.team_id))
        .where(*here, lo.agent.is_not(None))
    )
    base = [Base(*r) for r in conn.execute(query)]
    query = (
        select(k.c.team_id, func.count())
        .join_from(team_round, k, and_(tr.game_id == k.c.game_id, tr.team_id == k.c.team_id))
        .where(*here)
        .group_by(k.c.team_id)
    )
    return Place(found, base, dict(conn.execute(query).all()))


# The team's spots on one side: the clustering above over the team's casts, ranked by its share;
# the 8 most used of each class are counted against the league (other teams, same window, map and
# side) and kept when used in `MIN_GAMES` maps. Each comes with its centre in centimetres, a real
# cast, for counters built at export; the centre is never stored.
def side_spots(
    p: Place, team: str, side: Side, box: maps.Box, cls: dict[str, str]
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
        (i for i, t in enumerate(team_shares) if t["rounds"]["x"]),
        key=lambda i: (-team_shares[i]["rounds"]["x"], *at[i]),
    )
    top = sorted(
        {i for k in CLASSES for i in [j for j in order if cls[at[j][0]] == k][:TOP_SPOTS]},
        key=order.index,
    )
    league = shares(
        [agents[j] for j in top],
        spot_hits((c for c in on_side if c.team_id != team), [at[j] for j in top], UTILITY_RADIUS),
        [b for b in base if b.team_id != team],
    )
    seen = describe(mine, [at[j] for j in top])
    out = []
    for i, j in enumerate(top):
        games, early = team_shares[j]["games"], seen[i]["early"]
        if games["x"] < MIN_GAMES:
            continue
        r, lg = team_shares[j]["rounds"], league[i]["rounds"]
        gap = round(100 * r["x"] / max(r["n"], 1) - 100 * lg["x"] / max(lg["n"], 1))
        # no league sample on the agent: nothing to be above, so never "theirs"
        kind = habit(games["x"], games["n"], gap, setup=2 * early["x"] > early["n"])
        spot = Spot(
            cell=maps.cell_of(at[j][1], at[j][2], box),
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
                    x=len({(c.game_id, c.round) for c in found}), n=rounds, unit=Unit.rounds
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


# Both sides' spots of the team on one map in the window, each with its centre in centimetres (for
# the matchup's counters, at export only); None without the map's box. Kept until the export clears
# it, so the spots and the counters cluster once.
@cache
def located(
    conn: Connection, team: str, window: str, map_name: str
) -> tuple[list[AbilityRow], list[tuple[Spot, tuple[float, float]]]] | None:
    box = maps.boxes(conn).get(map_name)
    if box is None:
        return None
    p = place(conn, window, map_name)
    # a handle is named only for a player on the players answer: the same `MIN_GAMES` maps floor
    named = pools(conn).get((team, window), Pools()).maps
    allowed = {h for pid, h in rows.handles(conn).items() if pid in named}
    # only the team's own casts name a player; the league's are counted by position alone
    shown = [
        c._replace(player=c.player if c.player in allowed else None) if c.team_id == team else c
        for c in p.casts
    ]
    p = p._replace(casts=shown)
    mine = [c for c in shown if c.team_id == team]
    table = _abilities([c for c in mine if c.ability is not None], p.rounds.get(team, 0))
    cls: dict[str, str] = {}
    for c in mine:
        if c.ability is not None:
            cls[c.ability] = max(cls.get(c.ability, c.cls), c.cls)
    sides = (Side.attacker, Side.defender)
    return table, [found for side in sides for found in side_spots(p, team, side, box, cls)]


# B8: the team's repeated utility spots on one map in the window, and its ability table. The
# export calls it window by window and map by map, so each place is read once.
def build(conn: Connection, team: str, window: str, map_name: str) -> SpotsOut | None:
    found = located(conn, team, window, map_name)
    if found is None:
        return None
    table, spots = found
    return SpotsOut(
        grid=GRID,
        spots=sorted(
            (spot for spot, _ in spots),
            key=lambda s: (-s.rounds.x, s.side, s.cell, s.ability, s.agent),
        ),
        abilities=table,
    )
