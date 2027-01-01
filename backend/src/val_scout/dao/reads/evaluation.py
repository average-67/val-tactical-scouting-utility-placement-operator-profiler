from collections import Counter, defaultdict
from typing import TYPE_CHECKING, NamedTuple

from val_scout.dao.reads.events import kills, loadouts
from val_scout.dao.reads.games import games
from val_scout.dao.reads.rounds import round_facts
from val_scout.dao.store import kept

if TYPE_CHECKING:
    from collections.abc import Iterator, Mapping
    from datetime import datetime

    from val_scout.dao.store import Store
    from val_scout.schemas.enums import Weapon

type Hits = tuple[int, int]


class Unit(NamedTuple):
    game: int
    series: int
    event: str
    at: datetime
    team: str
    map: str
    won: bool

    @property
    def pair(self) -> tuple[int, str]:
        return self.game, self.team


class Worn(NamedTuple):
    unit: Unit
    player: int
    agent: str
    rounds: int
    held: int


class Lived(NamedTuple):
    unit: Unit
    player: int
    agent: str
    rounds: int
    died: int
    won: int


@kept
def units(store: Store) -> list[Unit]:
    found = [
        Unit(g.game, g.series, g.event, g.started_at, team, g.map, g.winner == team)
        for g in games(store)
        for team in g.teams
    ]
    return sorted(found, key=lambda u: (u.at, u.game, u.team))


def held_by_side(store: Store, weapon: Weapon) -> Iterator[tuple[Unit, str, Hits]]:
    facts = round_facts(store)
    for unit in units(store):
        found: dict[str, Counter[bool]] = defaultdict(Counter)
        for r in facts.get(unit.pair, {}).values():
            found[r.side][weapon in r.weapons] += 1
        for side, held in sorted(found.items()):
            yield unit, side, (held[True], held.total())


def won_by_buy(store: Store) -> Iterator[tuple[Unit, str, Hits]]:
    facts = round_facts(store)
    for unit in units(store):
        found: dict[str, Counter[bool]] = defaultdict(Counter)
        for r in facts.get(unit.pair, {}).values():
            if r.buy is not None:
                found[r.buy][r.won] += 1
        for buy, won in sorted(found.items()):
            yield unit, buy, (won[True], won.total())


def worn(store: Store, weapon: Weapon) -> Iterator[Worn]:
    for unit in units(store):
        found: dict[tuple[int, str], Counter[bool]] = defaultdict(Counter)
        for r in loadouts(store).get(unit.pair, ()):
            if r.agent:
                found[r.player, r.agent][r.weapon == weapon] += 1
        for (player, agent), held in sorted(found.items()):
            yield Worn(unit, player, agent, held.total(), held[True])


def _deaths(store: Store, game: int) -> Mapping[int, int]:
    return Counter(
        player for _, player in {(k.round, k.victim) for k in kills(store).get(game, ())}
    )


def lived(store: Store) -> Iterator[Lived]:
    for unit in units(store):
        died = _deaths(store, unit.game)
        found: dict[tuple[int, str], Counter[bool]] = defaultdict(Counter)
        for r in loadouts(store).get(unit.pair, ()):
            if r.agent:
                found[r.player, r.agent][r.won] += 1
        for (player, agent), won in sorted(found.items()):
            yield Lived(unit, player, agent, won.total(), died[player], won[True])
