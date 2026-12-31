import statistics
from collections import Counter, defaultdict
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.agents.abilities import CLASSES, utility_class
from val_scout.core.fights.aim import AIM_SHOWN
from val_scout.core.map.minimaps import place as in_cm
from val_scout.core.map.points import Point
from val_scout.core.rules import PLAYER_SETUP_T, SETUP_T, habit
from val_scout.core.windows import ALL
from val_scout.dao.reads import events
from val_scout.dao.reads.games import seats, window_games
from val_scout.dao.store import kept
from val_scout.schemas.enums import SpotHabit
from val_scout.services.spots.cluster import (
    UTILITY_RADIUS,
    AbilityPoint,
    Base,
    Cast,
    SideIndex,
    candidates,
    cast_index,
    league_hits_by_spot,
    side_index,
    spot_hits,
)
from val_scout.services.spots.picks import is_setup
from val_scout.services.spots.shares import NONE, Rounds, Shares, played_index, shares_of

if TYPE_CHECKING:
    from collections.abc import Collection, Iterable, Iterator

    from val_scout.core.fights.aim import Vec
    from val_scout.core.numbers.evidence import Share
    from val_scout.dao.reads.games import Game
    from val_scout.dao.store import Store
    from val_scout.services.spots.cluster import RoundKey

TOP_SPOTS = 8
SIDES = ("attacker", "defender")


class Place(NamedTuple):
    casts: list[Cast]
    base: list[Base]


def casts_in(
    store: Store, map_name: str, games: Iterable[Game], team: str | None = None
) -> Iterator[Cast]:
    found = events.casts(store, map_name)
    for g in games:
        for side in g.teams if team is None else (team,):
            agent_of = {x.player: x.agent for x in seats(store).get((g.game, side), ())}
            for c in found.get((g.game, side), ()):
                cls = utility_class(c.ability, c.slot)
                seen = c.view_x == c.view_x and cls in AIM_SHOWN
                x, y = in_cm(map_name, c.u, c.v)
                yield Cast(
                    side,
                    g.game,
                    c.round,
                    c.t,
                    c.player,
                    c.side,
                    c.ability,
                    x,
                    y,
                    agent_of.get(c.player),
                    cls,
                    (c.view_x, c.view_y, c.view_z) if seen else None,
                )


def base_in(store: Store, games: Iterable[Game]) -> Iterator[Base]:
    found = events.loadouts(store)
    for g in games:
        for team in g.teams:
            for x in found.get((g.game, team), ()):
                if x.agent:
                    yield Base(x.agent, g.game, x.round, team, x.side)


def place(store: Store, window: str, map_name: str) -> Place:
    games = window_games(store, window, map_name)
    return Place([*casts_in(store, map_name, games)], [*base_in(store, games)])


class League(NamedTuple):
    index: dict[str, SideIndex]
    played: dict[str, dict[str, Rounds]]
    games: frozenset[int] | None = None

    @classmethod
    def of(cls, casts: list[Cast], base: list[Base]) -> League:
        return cls(
            {side: side_index(casts, side) for side in SIDES},
            {side: played_index(base, side) for side in SIDES},
        )


@kept
def everyone(store: Store, map_name: str) -> League:
    games = window_games(store, ALL, map_name)
    return League(
        {
            side: cast_index(c for c in casts_in(store, map_name, games) if c.side == side)
            for side in SIDES
        },
        {side: played_index(base_in(store, games), side) for side in SIDES},
    )


def league(store: Store, window: str, map_name: str) -> League:
    games = frozenset(g.game for g in window_games(store, window, map_name))
    return everyone(store, map_name)._replace(games=games)


class Found(NamedTuple):
    at: AbilityPoint
    agent: str
    side: str
    cls: str
    casts: list[Cast]
    hits: list[RoundKey]
    played: Rounds
    share: Shares
    league: Share
    habit: SpotHabit
    owner: int | None

    @property
    def ability(self) -> str:
        return self.at.ability

    @property
    def point(self) -> Point:
        return Point(self.at.x, self.at.y)

    @property
    def x(self) -> float:
        return self.at.x

    @property
    def y(self) -> float:
        return self.at.y

    @property
    def early(self) -> int:
        return sum(c.t < SETUP_T for c in self.casts)

    @property
    def times(self) -> list[float]:
        return [c.t for c in self.casts if c.t >= 0]

    @property
    def median(self) -> float | None:
        return statistics.median(self.times) if self.times else None

    @property
    def views(self) -> list[tuple[int, Vec]]:
        return [(c.game, c.view) for c in self.casts if c.view]


def _near(found: Iterable[Cast], at: AbilityPoint) -> list[Cast]:
    limit = UTILITY_RADIUS * UTILITY_RADIUS
    return [c for c in found if (c.x - at.x) ** 2 + (c.y - at.y) ** 2 < limit]


def _owner(casts: list[Cast], kind: SpotHabit, league: Share) -> int | None:
    players = {c.player for c in casts}
    fast = 2 * sum(c.t < PLAYER_SETUP_T for c in casts) > len(casts)
    theirs = kind == SpotHabit.theirs and league.total and fast and len(players) == 1
    return players.pop() if theirs else None


def _percent(share: Share) -> float:
    return 100 * share.count / max(share.total, 1)


def side_spots(  # noqa: PLR0913
    casts: Iterable[Cast],
    team: str,
    games: Collection[int],
    side: str,
    league: League,
    *,
    met: Collection[int] | None = None,
) -> list[Found]:
    by_ability: dict[str, list[Cast]] = defaultdict(list)
    for c in casts:
        if c.side == side:
            by_ability[c.ability].append(c)
    mine = [c for found in by_ability.values() for c in found]
    found = candidates(mine)
    cls = {ability: max(c.cls for c in made) for ability, made in by_ability.items()}
    everyone = league.played[side]
    played = [everyone.get(f.agent, NONE).of_team(team, games) for f in found]
    hits = spot_hits(mine, [f.at for f in found])
    share = shares_of(hits, played)
    order = sorted(
        (i for i, s in enumerate(share) if s.rounds.count),
        key=lambda i: (-share[i].rounds.count, *found[i].at),
    )
    per_class = Counter[str]()
    top = []
    for i in order:
        kind = cls[found[i].at.ability]
        per_class[kind] += 1
        if kind in CLASSES and per_class[kind] <= TOP_SPOTS:
            top.append(i)
    without = games if met is None else met
    others = {
        agent: everyone.get(agent, NONE).league(without, league.games)
        for agent in {found[i].agent for i in top}
    }
    rest = shares_of(
        league_hits_by_spot(league.index[side], team, [found[i].at for i in top]),
        [others[found[i].agent] for i in top],
    )
    out = []
    for i, theirs in zip(top, rest, strict=True):
        at, agent = found[i]
        here = _near(by_ability[at.ability], at)
        early = sum(c.t < SETUP_T for c in here)
        gap = round(_percent(share[i].rounds) - _percent(theirs.rounds))
        setup = is_setup(early, len(here))
        kind = habit(share[i].games.count, share[i].games.total, gap, setup=setup)
        out.append(
            Found(
                at=at,
                agent=agent,
                side=side,
                cls=cls[at.ability],
                casts=here,
                hits=played[i].hits(hits[i]),
                played=played[i],
                share=share[i],
                league=theirs.rounds,
                habit=kind,
                owner=_owner(here, kind, theirs.rounds),
            )
        )
    return out
