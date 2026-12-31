from collections import Counter, defaultdict
from functools import cache
from typing import TYPE_CHECKING, Any, NamedTuple

from val_scout.core.evidence import Share
from val_scout.core.order import ranked
from val_scout.core.rules import LATE_MAP
from val_scout.core.weapons import TIERS, WeaponTier
from val_scout.dao.reads.events import kills, loadouts
from val_scout.dao.reads.games import games_by_id, seats, window_games
from val_scout.dao.reads.rounds import round_facts
from val_scout.dao.store import kept
from val_scout.schemas.enums import BuyKind, Weapon
from val_scout.schemas.operator import (
    AgentHold,
    AgentOperatorRank,
    BySide,
    LastHolder,
    MapHold,
    MapNumberHold,
    OperatorOut,
    PlayerHold,
    TierHold,
    WeaponHeld,
)
from val_scout.services.slices import detail_games, league, lineup, own

if TYPE_CHECKING:
    from collections.abc import Callable, Mapping

    from val_scout.dao.reads.events import Loadout
    from val_scout.dao.reads.rounds import RoundFact
    from val_scout.dao.store import Store
    from val_scout.services.slices import Counted, Pair, Slice

BLOCK_WEAPONS = frozenset({Weapon.operator, Weapon.outlaw, Weapon.judge})
GUN_BUYS = frozenset({BuyKind.half, BuyKind.full})


class Armed(NamedTuple):
    side: str
    buy: str | None
    won: bool
    late: bool
    weapons: frozenset[str]
    tiers: frozenset[str]


class Holder(NamedTuple):
    weapon: str
    player: int
    agent: str | None
    side: str
    buy: str | None
    won: bool
    duel_won: bool | None


@cache
def _same[T](value: frozenset[T]) -> frozenset[T]:
    return value


@kept
def armed_rounds(store: Store) -> Counted[Armed]:
    out: dict[Pair, Counter[Armed]] = {}
    for (game, team), rounds in round_facts(store).items():
        tiers: dict[int, set[str]] = defaultdict(set)
        for held in loadouts(store).get((game, team), ()):
            if tier := TIERS.get(held.weapon or held.sidearm or ""):
                tiers[held.round].add(tier)
        late = games_by_id(store)[game].game_number >= LATE_MAP
        out[game, team] = Counter(
            Armed(
                r.side,
                r.buy,
                r.won,
                late,
                _same(frozenset(r.weapons) & {*Weapon}),
                _same(frozenset(tiers[number])),
            )
            for number, r in rounds.items()
        )
    return out


def _duel_won(held: Loadout, r: RoundFact) -> bool | None:
    if held.player == r.opening_killer:
        return True
    return False if held.player == r.opening_victim else None


@kept
def holders(store: Store) -> Counted[Holder]:
    out: dict[Pair, Counter[Holder]] = {}
    for pair, found in loadouts(store).items():
        rounds = round_facts(store)[pair]
        counted = Counter(
            Holder(
                held.weapon,
                held.player,
                held.agent,
                held.side,
                rounds[held.round].buy,
                bool(held.won),
                _duel_won(held, rounds[held.round]),
            )
            for held in found
            if held.weapon in {*Weapon}
        )
        if counted:
            out[pair] = counted
    return out


def _count[K](found: Mapping[K, int], wanted: Callable[[K], object] = lambda _: True) -> int:
    return sum(n for key, n in found.items() if wanted(key))


def _share[K](
    found: Mapping[K, int], did: Callable[[K], object], of: Callable[[K], object] = lambda _: True
) -> Share:
    chances = {key: n for key, n in found.items() if of(key)}
    return Share(count=_count(chances, did), total=_count(chances))


def _by_side(found: Mapping[Armed, int], did: Callable[[Armed], object]) -> BySide:
    return BySide(
        **{
            side: _share(found, did, lambda r, at=side: r.side == at)
            for side in BySide.model_fields
        }
    )


def _opening_duels(found: Mapping[Holder, int]) -> Share:
    return _share(found, lambda h: h.duel_won, lambda h: h.duel_won is not None)


def _held(store: Store, pair: Pair, weapon: Weapon) -> dict[Holder, int]:
    return {h: n for h, n in holders(store).get(pair, {}).items() if h.weapon == weapon}


def _league_ranks(store: Store, s: Slice, weapon: Weapon) -> list[AgentOperatorRank]:
    rounds, maps = Counter[str](), Counter[str]()
    for g in window_games(store, s.window):
        for team in g.teams:
            held = _held(store, (g.game, team), weapon) if s.keeps(g, team) else {}
            if held:
                maps.update({x.agent for x in seats(store)[g.game, team] if x.agent})
                for h, n in held.items():
                    if h.agent:
                        rounds[h.agent] += n
    found = [
        AgentOperatorRank(agent=a, rounds=rounds[a], maps=maps[a])
        for a in rounds.keys() | maps.keys()
    ]
    return sorted(found, key=lambda r: (-(r.rounds / r.maps if r.maps else 0), r.agent))


def league_ranks(store: Store, s: Slice, weapon: Weapon) -> list[AgentOperatorRank]:
    key = (league_ranks, s.window, s.opponent, weapon)
    return store.keep_recent(key, lambda: _league_ranks(store, s, weapon))


class Holds:
    def __init__(self, store: Store, s: Slice, weapon: Weapon) -> None:
        self.store, self.s, self.weapon = store, s, weapon
        self.names = lineup(store, s)
        self.games = detail_games(store, s)
        self.per_game = {
            g.game: found for g in self.games if (found := _held(store, (g.game, s.team), weapon))
        }
        self.mine = own(store, armed_rounds, s)
        self.others = league(store, armed_rounds, s)
        self.holders: Counter[Holder] = Counter()
        for found in self.per_game.values():
            self.holders.update(found)

    def held(self, r: Armed) -> bool:
        return self.weapon in r.weapons

    def held_in_gun_buy(self, r: Armed) -> bool:
        return self.weapon in r.weapons and r.buy in GUN_BUYS

    def _maps_of(self, wanted: Callable[[Holder], object]) -> Share:
        count = sum(any(map(wanted, found)) for found in self.per_game.values())
        return Share(count=count, total=len(self.games))

    def _block(self, wanted: Callable[[Holder], object]) -> dict[str, Any]:
        mine = {h: n for h, n in self.holders.items() if wanted(h)}
        won_with, held = _count(mine, lambda h: h.won), _count(mine)
        won, rounds = _count(self.mine, lambda r: r.won), _count(self.mine)
        return {
            "held": Share(count=held, total=_count(self.mine, self.held)),
            "maps": self._maps_of(wanted),
            "hold": BySide(
                **{
                    side: Share(
                        count=_count(mine, lambda h, at=side: h.side == at),
                        total=_count(self.mine, lambda r, at=side: r.side == at),
                    )
                    for side in BySide.model_fields
                }
            ),
            "won_with": Share(count=won_with, total=held),
            "won_without": Share(count=won - won_with, total=rounds - held),
            "opening_duels": _opening_duels(mine),
        }

    def by_agent(self) -> list[AgentHold]:
        if self.weapon not in BLOCK_WEAPONS:
            return []
        found = [
            AgentHold(agent=a, **self._block(lambda h, a=a: h.agent == a))
            for a in {h.agent for h in self.holders if h.agent}
        ]
        return sorted(found, key=lambda a: (-a.held.count, a.agent))

    def by_player(self) -> list[PlayerHold]:
        if self.weapon not in BLOCK_WEAPONS:
            return []
        found = [
            PlayerHold(player=self.names[p], **self._block(lambda h, p=p: h.player == p))
            for p in {h.player for h in self.holders}
            if p in self.names
        ]
        return sorted(found, key=lambda p: (-p.held.count, p.player))

    def last_holders(self) -> list[LastHolder]:
        if self.weapon not in BLOCK_WEAPONS:
            return []
        last: dict[str, tuple[int, str]] = {}
        for game, found in self.per_game.items():
            rounds: dict[str, Counter[int]] = defaultdict(Counter)
            for h, n in found.items():
                if h.agent and h.player in self.names:
                    rounds[h.agent][h.player] += n
            last |= {agent: (game, self.names[ranked(c, 1)[0][0]]) for agent, c in rounds.items()}
        newest = next(reversed(self.per_game), None)
        out = [
            LastHolder(
                agent=agent,
                player=player,
                maps=self._maps_of(lambda h, a=agent: h.agent == a),
                last_map_holder=game == newest,
            )
            for agent, (game, player) in last.items()
        ]
        return sorted(out, key=lambda h: (-h.maps.count, h.agent))

    def main_holder(self) -> str | None:
        rounds: Counter[str] = Counter()
        for h, n in self.holders.items():
            if h.player in self.names:
                rounds[self.names[h.player]] += n
        return next((name for name, _ in ranked(rounds, 1)), None)

    def changes_hands(self, map_name: str | None = None) -> Share:
        found = [
            len({h.player for h in self.per_game[g.game]})
            for g in self.games
            if g.game in self.per_game and map_name in {None, g.map}
        ]
        return Share(count=sum(n > 1 for n in found), total=len(found))

    def by_map(self) -> list[MapHold]:
        found = [
            MapHold(
                map=m,
                hold=_share(own(self.store, armed_rounds, self.s.on(m)), self.held),
                changes_hands=self.changes_hands(m),
            )
            for m in {g.map for g in self.games}
        ]
        return sorted(found, key=lambda h: (-h.hold.total, h.map))

    def by_map_number(self) -> MapNumberHold:
        full = {r: n for r, n in self.mine.items() if r.buy == BuyKind.full}
        return MapNumberHold(
            early=_share(full, self.held, lambda r: not r.late),
            late=_share(full, self.held, lambda r: r.late),
        )

    def pickups(self) -> Share:
        rounds: dict[tuple[int, int], bool] = {}
        for g in self.games:
            held = {
                (x.round, x.player): x.weapon
                for x in loadouts(self.store).get((g.game, self.s.team), ())
            }
            for k in kills(self.store).get(g.game, ()):
                if k.weapon == self.weapon and k.killer_team == self.s.team:
                    bought = held.get((k.round, k.killer), self.weapon) == self.weapon
                    key = (g.game, k.round)
                    rounds[key] = rounds.get(key, False) or not bought
        return Share(count=sum(rounds.values()), total=len(rounds))

    def tiers(self) -> list[TierHold]:
        if self.weapon != Weapon.operator:
            return []
        out = []
        for tier in WeaponTier:

            def has(r: Armed, tier: str = tier) -> bool:
                return tier in r.tiers

            held = _share(self.mine, has)
            if held.count:
                out.append(
                    TierHold(
                        tier=tier,
                        held=held,
                        won=_share(self.mine, lambda r: r.won, has),
                        by_side=_by_side(self.mine, has),
                        league_held=_share(self.others, has),
                    )
                )
        return sorted(out, key=lambda h: (-h.held.count, h.tier))

    def out(self) -> OperatorOut:
        mine, others, held = self.mine, self.others, self.held
        rest = {h: n for h, n in self._league_holders().items() if h.weapon == self.weapon}
        return OperatorOut(
            tiers=self.tiers(),
            last_holder=self.last_holders(),
            holder_agents=league_ranks(self.store, self.s, self.weapon)
            if self.weapon == Weapon.operator
            else [],
            hold=_by_side(mine, held),
            by_buy={b: _share(mine, held, lambda r, b=b: r.buy == b) for b in BuyKind},
            main_holder=self.main_holder(),
            changes_hands=self.changes_hands(),
            pickups=self.pickups(),
            won_with=_share(mine, lambda r: r.won, held),
            won_without=_share(mine, lambda r: r.won, lambda r: not held(r)),
            opening_duels=_opening_duels(self.holders),
            league_opening_duels=_opening_duels(rest),
            gun_buys=_by_side(mine, self.held_in_gun_buy),
            league_hold=_by_side(others, held),
            league_gun_buys=_by_side(others, self.held_in_gun_buy),
            league_won_with=_share(others, lambda r: r.won, held),
            league_won_without=_share(others, lambda r: r.won, lambda r: not held(r)),
            by_map_number=self.by_map_number(),
            by_map=self.by_map(),
            by_agent=self.by_agent(),
            by_player=self.by_player(),
        )

    def _league_holders(self) -> Counter[Holder]:
        return league(self.store, holders, self.s)


def build(store: Store, s: Slice, weapon: Weapon = Weapon.operator) -> OperatorOut | None:
    return Holds(store, s, weapon).out() if detail_games(store, s) else None


def held_both(hold: BySide) -> Share:
    a, d = hold.attacker, hold.defender
    return Share(count=a.count + d.count, total=a.total + d.total)


def weapons_held(read: Callable[[Weapon], OperatorOut | None]) -> list[WeaponHeld]:
    return [
        WeaponHeld(weapon=w, held=held_both(found.hold), league=held_both(found.league_hold))
        for w in Weapon
        if (found := read(w))
    ]
