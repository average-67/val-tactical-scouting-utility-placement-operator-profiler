from collections import Counter, defaultdict
from typing import TYPE_CHECKING, NamedTuple

from sqlalchemy import select

from val_scout.dao import tables as t
from val_scout.dao.reads.events import grouped
from val_scout.dao.store import kept

if TYPE_CHECKING:
    from val_scout.dao.reads.events import Rows
    from val_scout.dao.store import Store

type Pair = tuple[int, str]


@kept
def weapon_kills(store: Store) -> dict[Pair, dict[tuple[int, str], int]]:
    c = t.weapon_kills.c
    query = select(c.game, c.team, c.player, c.weapon, c.kills)
    found: dict[Pair, dict[tuple[int, str], int]] = defaultdict(dict)
    for game, team, player, weapon, n in store.rows(query.where(store.in_scope(t.weapon_kills))):
        found[game, team][player, weapon] = n
    return dict(found)


@kept
def assists(store: Store) -> dict[Pair, dict[tuple[int, int], int]]:
    c = t.assists.c
    query = select(c.game, c.team, c.killer, c.assister, c.kills)
    found: dict[Pair, dict[tuple[int, int], int]] = defaultdict(dict)
    for game, team, killer, assister, n in store.rows(query.where(store.in_scope(t.assists))):
        found[game, team][killer, assister] = n
    return dict(found)


class RoundCounts(NamedTuple):
    attack_rounds: int = 0
    defense_rounds: int = 0
    survived: int = 0
    plants: int = 0
    defuses: int = 0
    kills_2: int = 0
    kills_3: int = 0
    kills_4: int = 0
    kills_5: int = 0

    @property
    def rounds(self) -> int:
        return self.attack_rounds + self.defense_rounds


@kept
def round_counts(store: Store) -> dict[Pair, dict[int, RoundCounts]]:
    c = t.round_counts.c
    query = select(c.game, c.team, c.player, *(c[name] for name in RoundCounts._fields))
    found: dict[Pair, dict[int, RoundCounts]] = defaultdict(dict)
    for game, team, player, *row in store.rows(query.where(store.in_scope(t.round_counts))):
        found[game, team][player] = RoundCounts(*row)
    return dict(found)


class SideChoice(NamedTuple):
    map: str
    by: str
    side: str


@kept
def side_choices(store: Store) -> dict[int, list[SideChoice]]:
    c = t.vetoes.c
    query = select(c.series, c.map, c.side_by, c.side).where(c.side.is_not(None))
    found: dict[int, list[SideChoice]] = defaultdict(list)
    for series, *row in store.rows(query.order_by(c.series, c.step)):
        found[series].append(SideChoice(*row))
    return dict(found)


@kept
def gun_sources(store: Store) -> dict[Pair, Counter[str]]:
    c = t.loadouts.c
    found: dict[Pair, Counter[str]] = defaultdict(Counter)
    for game, team, source in store.rows(
        select(c.game, c.team, c.gun_from).where(c.gun_from.is_not(None))
    ):
        found[game, team][source] += 1
    return dict(found)


class Orb(NamedTuple):
    game: int
    team: str
    side: str
    u: float
    v: float


@kept
def orbs(store: Store) -> dict[str, Rows[Orb]]:
    return grouped(store, t.orbs, Orb, ["map"], ["game", "round", "team", "u", "v"])
