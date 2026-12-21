# A utility spot is a real caster position, in centimetres. Its share counts rounds with a cast
# within 3.5 m, out of rounds where its agent was played; the league uses the same denominator rule.


import pickle
import statistics
import sys
from collections import Counter, defaultdict
from compression import zstd
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core import callouts, minimaps
from val_scout.core.abilities import CLASSES, utility_class
from val_scout.core.aim import AIM_SHOWN
from val_scout.core.evidence import Share
from val_scout.core.floor import GRID
from val_scout.core.minimaps import MINIMAPS
from val_scout.core.order import ranked
from val_scout.core.points import Point
from val_scout.core.rules import (
    PLAYER_SETUP_T,
    SETUP_T,
    habit,
)
from val_scout.core.windows import split_opponent
from val_scout.dao.build_reads import positions as position_reads
from val_scout.dao.run_cache import per_run
from val_scout.schemas.enums import BuyKind, Side, SpotHabit
from val_scout.schemas.maps import Frame
from val_scout.schemas.spots import AbilityRow, Spot, SpotsOut
from val_scout.services import game_refs, rows
from val_scout.services.ledger import GameInfo, game_info
from val_scout.services.spots.aim import aim_index, aim_line
from val_scout.services.spots.cluster import (
    UTILITY_RADIUS,
    AbilityPoint,
    Base,
    Cast,
    RoundKey,
    candidates,
    casts_by_team,
    league_hits_by_spot,
    side_index,
    spot_hits_by_spot,
)
from val_scout.services.spots.picks import is_setup
from val_scout.services.spots.review import annotate
from val_scout.services.spots.shares import AgentRounds, TeamRounds, played_index, shares_of

if TYPE_CHECKING:
    from collections.abc import Callable, Collection, Iterable

    from sqlalchemy import Connection

    from val_scout.schemas.common import GameRef

TOP_SPOTS = 8  # spots kept per side and utility class


def describe(found: Iterable[Cast], spots: list[AbilityPoint]) -> list[dict]:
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
        # the one named player behind every cast here; any unnamed cast leaves it null
        handles = {c.player for c in here}
        out.append(
            {
                "uses": len(here),
                "owner": next(iter(handles)) if len(handles) == 1 and None not in handles else None,
                "fast": sum(c.t is not None and c.t < PLAYER_SETUP_T for c in here),
                "buy_phase": sum(c.t is not None and c.t < 0 for c in here),
                "median_t": statistics.median(times) if times else None,
                "timed": len(live),
                "players": ranked(Counter(c.player for c in here if c.player is not None), 3),
                "side": next(
                    iter(ranked(Counter(c.side for c in here if c.side is not None), 1)), ("",)
                )[0],
                "views": [(c.game_id, c.view) for c in here if c.view is not None],
                "early": {
                    "count": sum(c.t is not None and c.t < SETUP_T for c in here),
                    "total": len(here),
                },
            }
        )
    return out


# Read once per window and map during export.
class Place(NamedTuple):
    casts: list[Cast]
    base: list[Base]  # the rounds each agent was played
    rounds: dict[str, int]  # each team's rounds


# One map's casts, agent rounds and team rounds for the windows asked for, three reads per map
# instead of three per window and map; a cast that belongs to many windows is built once. The export
# asks for the windows of one job in one call (`prepare`), so a job holds only its own windows; any
# other window is read when first needed. One map is held at a time.
class PlaceCache:
    def __init__(self) -> None:
        self.found: dict[tuple[Connection, str], dict[str, Place]] = {}

    def prepare(self, conn: Connection, map_name: str, windows: Collection[str]) -> None:
        held = self.found.get((conn, map_name), {})
        self.found = {(conn, map_name): held}  # one map at a time
        missing = sorted(set(windows) - held.keys())
        if missing:
            held.update(_read_places(conn, map_name, missing))

    def __call__(self, conn: Connection, window: str, map_name: str) -> Place:
        self.prepare(conn, map_name, [window])
        return self.found[conn, map_name][window]

    def cache_clear(self) -> None:
        self.found.clear()


# the same text from the database is a new string each row: a game's ID was held once per cast
def _one(value: object) -> object:
    return sys.intern(value) if type(value) is str else value


def _read_places(conn: Connection, map_name: str, windows: list[str]) -> dict[str, Place]:
    k = rows.kept(conn)
    handles = rows.handles(conn)
    found: dict[str, list[Cast]] = defaultdict(list)
    same: dict[tuple, Cast] = {}
    for window, *r in position_reads.map_casts(conn, k, map_name, windows):
        key = tuple(map(_one, r))
        c = same.get(key)
        if c is None:
            cls = utility_class(r[6], r[10])
            view = (r[11], r[12], r[13]) if r[11] is not None and cls in AIM_SHOWN else None
            c = same[key] = Cast(*r[:10], handles.get(r[4]), cls, r[-1], view)
        found[window].append(c)
    base: dict[str, list[Base]] = defaultdict(list)
    seen: dict[tuple, Base] = {}
    for window, *r in position_reads.map_agent_rounds(conn, k, map_name, windows):
        key = tuple(map(_one, r))
        b = seen.get(key)
        if b is None:
            b = seen[key] = Base(*r)
        base[window].append(b)
    rounds: dict[str, dict[str, int]] = defaultdict(dict)
    for window, team, n in position_reads.map_team_rounds(conn, k, map_name, windows):
        rounds[window][team] = n
    # a window with nothing is held empty too, so it is not read again
    return {w: Place(found.get(w, []), base.get(w, []), rounds.get(w, {})) for w in windows}


place = per_run(PlaceCache())


# A team's casts and the class of each of its abilities.
class Own(NamedTuple):
    casts: list[Cast]
    cls: dict[str, str]
    league: Place | None = None  # the window the league is read in, when not the team's own
    info: GameInfo | None = None  # series and event of each game, for the concentration and check
    refs: dict[str, GameRef] | None = None  # each game's ref, for `games`


# The real cast centre, in centimetres, is used for export counters and never stored.
def side_spots(
    p: Place, team: str, side: Side, map_name: str, own: Own
) -> list[tuple[Spot, Point]]:
    cls = own.cls
    mine = [c for c in own.casts if c.side == side]
    found = candidates(mine)
    if not found:
        return []
    at = [AbilityPoint(c["ability"], c["x"], c["y"]) for c in found]
    agents = [c["agent"] for c in found]
    played = played_index(p.base, side)
    none = AgentRounds()
    team_hits = spot_hits_by_spot(mine, at, UTILITY_RADIUS)
    team_rounds = [TeamRounds(played.get(a, none), team, own=True) for a in agents]
    team_shares = shares_of(agents, team_hits, team_rounds)
    order = sorted(
        (i for i, t in enumerate(team_shares) if t["rounds"]["count"]),
        key=lambda i: (-team_shares[i]["rounds"]["count"], *at[i]),
    )
    top = sorted(
        {i for k in CLASSES for i in [j for j in order if cls[at[j].ability] == k][:TOP_SPOTS]},
        key=order.index,
    )
    lp = own.league or p
    league_played = played_index(lp.base, side)
    league = shares_of(
        [agents[j] for j in top],
        league_hits_by_spot(side_index(lp.casts, side), team, [at[j] for j in top], UTILITY_RADIUS),
        [TeamRounds(league_played.get(agents[j], none), team, own=False) for j in top],
    )
    seen = describe(mine, [at[j] for j in top])
    side_buys = (
        Counter(
            own.info.buy[g, r, team]
            for g, r in {
                (b.game_id, b.round) for b in p.base if b.team_id == team and b.side == side
            }
            if (g, r, team) in own.info.buy
        )
        if own.info
        else Counter()
    )
    out = []
    for i, j in enumerate(top):
        games, early = team_shares[j]["games"], seen[i]["early"]
        r, lg = team_shares[j]["rounds"], league[i]["rounds"]
        gap = round(100 * r["count"] / max(r["total"], 1) - 100 * lg["count"] / max(lg["total"], 1))
        # no league sample on the agent: nothing to be above, so never "theirs"
        kind = habit(
            games["count"], games["total"], gap, setup=is_setup(early["count"], early["total"])
        )
        owner = None
        if (
            kind == SpotHabit.theirs
            and lg["total"]
            and seen[i]["owner"]
            and 2 * seen[i]["fast"] > early["total"]
        ):
            owner = seen[i]["owner"]
        cell = minimaps.cell_of(map_name, at[j].x, at[j].y)
        hit = team_rounds[j].hits(team_hits.get(j, ())) if own.info else []
        concentration, check = annotate(hit, team_rounds[j], own.info) if own.info else (None, None)
        spot = Spot(
            cell=cell,
            callout=callouts.near(map_name, cell),
            side=side,
            ability=at[j].ability,
            agent=agents[j],
            rounds=Share(**r),
            league=Share(**lg),
            maps=Share(**games),
            by_buy=_by_buy(hit, side_buys, own.info),
            early=Share(**early),
            players=[name for name, _ in seen[i]["players"]],
            owner=owner,
            median_t=seen[i]["median_t"],
            timed=Share(count=seen[i]["timed"], total=seen[i]["uses"]),
            concentration=concentration,
            check=check,
            games=game_refs.newest(own.refs or {}, {g for g, _, _ in team_hits.get(j, ())}),
            aim=aim_line(
                map_name,
                (at[j].ability, Point(at[j].x, at[j].y)),
                seen[i]["views"],
                (lambda: aim_index(lp.casts, side), team),
                own.info,
            )
            if own.info
            else None,
        )

        out.append((spot, Point(at[j].x, at[j].y)))
    return out


def _by_buy(hit: list[RoundKey], side_buys: Counter[str], info: GameInfo | None) -> dict:
    if info is None:
        return {}
    spot_buys = Counter(info.buy[key] for key in hit if key in info.buy)
    return {b: Share(count=spot_buys[b], total=side_buys[b]) for b in BuyKind}


def _abilities(
    mine: list[Cast], rounds: int, refs: dict[str, GameRef] | None = None
) -> list[AbilityRow]:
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
                uses=Share(count=len(found), total=len(mine)),
                rounds=Share(
                    count=len({(c.game_id, c.round) for c in found if c.decided}), total=rounds
                ),
                buy_phase=Share(
                    count=sum(c.t is not None and c.t < 0 for c in found), total=len(found)
                ),
                median_t=statistics.median(times) if times else None,
                timed=Share(count=len(live), total=len(found)),
                # the most used handle; ties go to the first name
                top_player=min(players, key=lambda p: (-players[p], p), default=None),
                games=game_refs.newest(refs or {}, {c.game_id for c in found if c.decided}),
            )
        )
    return sorted(out, key=lambda a: (CLASSES.index(a.cls), -a.uses.count, a.ability, a.agent))


type Located = tuple[list[AbilityRow], list[tuple[Spot, Point]]] | None


# Kept until export clears it, so spots and counters cluster only once; the export's workers
# send theirs back to be added (`seed`). Those are kept as zstd frames of their pickle, as live
# objects they were about half of this process's memory in an export with one worker.
class LocatedCache:
    def __init__(self, compute: Callable[[Connection, str, str, str], Located]) -> None:
        self.compute = compute
        self.found: dict[tuple[Connection, str, str, str], Located] = {}
        self.seeded: dict[tuple[Connection, str, str, str], bytes] = {}
        # a worker's located, pickled there by claim share: the export forwards the bytes to the
        # claim shares, so this process neither unpickles nor pickles them again
        self.packed: dict[int, list[bytes]] = defaultdict(list)
        self.computed = 0  # entries this process worked out itself rather than being handed

    def __call__(self, conn: Connection, team: str, window: str, map_name: str) -> Located:
        key = (conn, team, window, map_name)
        if key in self.seeded:
            return pickle.loads(zstd.decompress(self.seeded[key]))  # noqa: S301 - our own bytes
        if key not in self.found:
            self.computed += 1
            self.found[key] = self.compute(conn, team, window, map_name)
        return self.found[key]

    def seed(self, conn: Connection, found: dict[tuple[str, str, str], Located]) -> None:
        self.seed_frames(conn, {key: self.frame(value) for key, value in found.items()})

    @staticmethod
    def frame(value: Located) -> bytes:
        return zstd.compress(pickle.dumps(value, pickle.HIGHEST_PROTOCOL))

    def seed_frames(self, conn: Connection, frames: dict[tuple[str, str, str], bytes]) -> None:
        self.seeded.update({(conn, *key): frame for key, frame in frames.items()})

    # the export's job is done with a window: what it worked out there is not read again
    def forget(self) -> None:
        self.found.clear()

    def cache_clear(self) -> None:
        self.found.clear()
        self.seeded.clear()
        self.packed.clear()


# The team's casts and the class of each of its abilities; only the team's own casts name a player,
# the league's are counted by position alone.
def own_casts(
    casts: list[Cast],
    league: Place | None = None,
    info: GameInfo | None = None,
    refs: dict[str, GameRef] | None = None,
) -> Own:
    cls: dict[str, str] = {}
    for c in casts:
        if c.ability is not None:
            cls[c.ability] = max(cls.get(c.ability, c.cls), c.cls)
    return Own(casts, cls, league, info, refs)


def _located(conn: Connection, team: str, window: str, map_name: str) -> Located:
    if map_name not in MINIMAPS:
        return None
    p = place(conn, window, map_name)
    # against one opponent the league is still every other team in the base window
    base = split_opponent(window)[0]
    league_place = place(conn, base, map_name)
    refs = game_refs.of_team(conn, team)
    own = own_casts(casts_by_team(p.casts).get(team, []), league_place, game_info(conn), refs)
    mine = own.casts
    table = _abilities([c for c in mine if c.ability is not None], p.rounds.get(team, 0), refs)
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
        metre=round(MINIMAPS[map_name].x_mult * 100, 5),
        spots=sorted(
            (spot for spot, _ in spots),
            key=lambda s: (-s.rounds.count, s.side, s.cell, s.ability, s.agent),
        ),
        abilities=table,
    )
