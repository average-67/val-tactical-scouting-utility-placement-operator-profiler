from collections import Counter, defaultdict
from math import dist
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.map.callouts import nearest, nearest_site, sites
from val_scout.core.map.floor import cell_at, centre, inside
from val_scout.core.numbers.evidence import Share
from val_scout.dao.reads.events import spike_acts
from val_scout.dao.reads.games import games_by_id, seats
from val_scout.dao.reads.rounds import OTHER_SIDE, round_facts
from val_scout.dao.reads.totals import orbs
from val_scout.dao.store import kept
from val_scout.schemas.enums import Side, SpikeAct
from val_scout.schemas.map.maps import FightBy
from val_scout.schemas.rounds.spike import (
    OrbSpot,
    SpikeMap,
    SpikeOut,
    SpikeSide,
    SpikeSite,
    SpikeSpot,
    SpikeTime,
)
from val_scout.services.matches.slices import detail_games, league, lineup, own

if TYPE_CHECKING:
    from collections.abc import Callable, Mapping

    from val_scout.dao.store import Store
    from val_scout.services.matches.slices import Counted, Pair, Slice

PARTS: tuple[tuple[int, int | None], ...] = ((0, 30), (30, 60), (60, None))
TOP_PLANTERS = 5
ORB_REACH = 0.1
ORB_RARE = 50

type Spot = tuple[float, float]


class Seen(NamedTuple):
    side: str
    won: bool
    planted: bool = False
    cell: int | None = None
    part: int = 0
    player: int | None = None
    agent: str = ""


@kept
def spike_rounds(store: Store) -> Counted[Seen]:
    plants: dict[int, dict[int, tuple]] = defaultdict(dict)
    for game, acts in spike_acts(store).items():
        agent_of = {
            seat.player: seat.agent
            for team in games_by_id(store)[game].teams
            for seat in seats(store).get((game, team), ())
        }
        for act in acts:
            if act.action != SpikeAct.planted:
                continue
            at = cell_at(act.u, act.v) if inside(act.u, act.v) else None
            part = next(i for i, (_, end) in enumerate(PARTS) if end is None or act.t < end)
            plants[game][act.round] = (True, at, part, act.player, agent_of.get(act.player) or "")
    out: dict[Pair, Counter[Seen]] = {}
    for (game, team), rounds in round_facts(store).items():
        planted = plants[game]
        out[game, team] = Counter(
            Seen(r.side, r.won, *planted.get(number, ())) for number, r in rounds.items()
        )
    return out


@kept
def defuse_taps(store: Store) -> Counted[tuple[str, bool]]:
    out: dict[Pair, Counter[tuple[str, bool]]] = defaultdict(Counter)
    for game, acts in spike_acts(store).items():
        begun = Counter(act.round for act in acts if act.action == SpikeAct.defuse_started)
        for team in games_by_id(store)[game].teams:
            facts = round_facts(store).get((game, team), {})
            for number, n in begun.items():
                if number in facts:
                    out[game, team][facts[number].side, n > 1] += 1
    return out


def _near(at: Spot, places: list[Spot]) -> int | None:
    return next((i for i, place in enumerate(places) if dist(at, place) <= ORB_REACH), None)


@kept
def orb_places(store: Store) -> dict[str, list[Spot]]:
    out: dict[str, list[Spot]] = {}
    for map_name, found in orbs(store).items():
        seen = Counter((round(o.u, 2), round(o.v, 2)) for o in found if inside(o.u, o.v))
        places: list[Spot] = []
        taken: Counter[int] = Counter()
        for at, n in sorted(seen.items(), key=lambda kv: (-kv[1], kv[0])):
            place = _near(at, places)
            if place is None:
                place = len(places)
                places.append(at)
            taken[place] += n
        out[map_name] = [at for i, at in enumerate(places) if taken[i] * ORB_RARE > taken.total()]
    return out


@kept
def orbs_taken(store: Store) -> Counted[tuple[str, int, bool]]:
    out: dict[Pair, Counter[tuple[str, int, bool]]] = defaultdict(Counter)
    for map_name, found in orbs(store).items():
        for o in found:
            place = _near((o.u, o.v), orb_places(store)[map_name])
            if place is None:
                continue
            other = games_by_id(store)[o.game].opponent(o.team)
            out[o.game, o.team][o.side, place, True] += 1
            out[o.game, other][OTHER_SIDE[o.side], place, False] += 1
    return out


class Tally:
    def __init__(self, found: Mapping[Seen, int], side: Side) -> None:
        self.found = {seen: n for seen, n in found.items() if seen.side == side}

    def count(self, wanted: Callable[[Seen], object]) -> int:
        return sum(n for seen, n in self.found.items() if wanted(seen))

    def cells(self, *, won: bool = False) -> Counter[int]:
        out: Counter[int] = Counter()
        for seen, n in self.found.items():
            if seen.cell is not None and seen.won >= won:
                out[seen.cell] += n
        return out


def _site(map_name: str, name: str, mine: Tally, rest: Tally) -> SpikeSite:
    def here(found: Counter[int]) -> Counter[int]:
        return Counter({c: n for c, n in found.items() if nearest_site(map_name, c) == name})

    cells, others = here(mine.cells()), rest.cells()
    return SpikeSite(
        site=name,
        planted=Share(count=cells.total(), total=mine.cells().total()),
        league=Share(count=here(others).total(), total=others.total()),
        won=Share(count=here(mine.cells(won=True)).total(), total=cells.total()),
        spots=[
            SpikeSpot(
                cell=c, u=centre(c)[0], v=centre(c)[1], planted=Share(count=n, total=cells.total())
            )
            for c, n in sorted(cells.items(), key=lambda kv: (-kv[1], kv[0]))
        ],
    )


def _planters(mine: Tally, names: dict[int, str]) -> list[FightBy]:
    by: dict[str, Counter[str]] = defaultdict(Counter)
    for seen, n in mine.found.items():
        if seen.planted and seen.player in names:
            by[names[seen.player]][seen.agent] += n
    top = sorted(by.items(), key=lambda kv: (-kv[1].total(), kv[0]))[:TOP_PLANTERS]
    return [
        FightBy(player=p, agent=min(a, key=lambda x: (-a[x], x)), count=a.total()) for p, a in top
    ]


def _tapped(found: Mapping[tuple[str, bool], int], side: Side) -> Share:
    return Share(count=found[side, True], total=found[side, True] + found[side, False])


def _orbs(store: Store, s: Slice, side: Side) -> list[OrbSpot]:
    found = own(store, orbs_taken, s)
    spots = [
        OrbSpot(
            u=u,
            v=v,
            callout=nearest(s.map or "", cell_at(u, v)),
            taken=Share(
                count=found[side, i, True], total=found[side, i, True] + found[side, i, False]
            ),
        )
        for i, (u, v) in enumerate(orb_places(store).get(s.map or "", ()))
    ]
    return sorted((o for o in spots if o.taken.total), key=lambda o: (-o.taken.total, o.u))


def _side(store: Store, s: Slice, side: Side, mine: Tally, rest: Tally) -> SpikeSide:
    map_name, names = s.map or "", lineup(store, s)
    n, league_n = mine.count(lambda seen: seen.planted), rest.count(lambda seen: seen.planted)
    found = [_site(map_name, name, mine, rest) for name in sites(map_name)]
    return SpikeSide(
        side=side,
        planted=Share(count=n, total=mine.count(bool)),
        league=Share(count=league_n, total=rest.count(bool)),
        won=Share(count=mine.count(lambda seen: seen.planted and seen.won), total=n),
        league_won=Share(count=rest.count(lambda seen: seen.planted and seen.won), total=league_n),
        times=[
            SpikeTime(
                from_s=a,
                to_s=b,
                planted=Share(
                    count=mine.count(lambda seen, i=i: seen.planted and seen.part == i), total=n
                ),
            )
            for i, (a, b) in enumerate(PARTS)
        ],
        sites=sorted(found, key=lambda site: (-site.planted.count, site.site)),
        planters=_planters(mine, names) if side == Side.attacker else [],
        tapped=_tapped(own(store, defuse_taps, s), side),
        league_tapped=_tapped(league(store, defuse_taps, s), side),
        orbs=_orbs(store, s, side),
    )


def _map(store: Store, s: Slice) -> SpikeMap:
    mine, rest = own(store, spike_rounds, s), league(store, spike_rounds, s)
    return SpikeMap(
        map=s.map or "",
        sides=[
            _side(store, s, side, Tally(mine, side), Tally(rest, side))
            for side in Side
            if any(seen.side == side for seen in mine)
        ],
    )


def build(store: Store, s: Slice) -> SpikeOut | None:
    maps = [_map(store, s.on(m)) for m in sorted({g.map for g in detail_games(store, s)})]
    return SpikeOut(maps=maps) if maps else None
