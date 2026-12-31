from collections import Counter, defaultdict
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.numbers.evidence import Share
from val_scout.core.numbers.order import ranked
from val_scout.dao.reads.events import loadouts
from val_scout.dao.reads.games import seats
from val_scout.dao.reads.totals import assists, weapon_kills
from val_scout.dao.store import kept
from val_scout.schemas.players import (
    AgentRate,
    AssistPair,
    Player,
    PlayersOut,
    Totals,
    WeaponKills,
)
from val_scout.services.fights import fights, lurk
from val_scout.services.matches.slices import games_in, lineup, own
from val_scout.services.players import next_agents, traits
from val_scout.services.utility import uses as utility_use

if TYPE_CHECKING:
    from val_scout.dao.reads.games import Seat
    from val_scout.dao.store import Store
    from val_scout.services.matches.slices import Counted, Pair, Slice

LAST_MAPS = 20
ABILITY = "ability"


class Played(NamedTuple):
    seat: Seat
    won: bool


class Mapped(NamedTuple):
    map: str
    agent: str | None


@kept
def player_rounds(store: Store) -> Counted[int]:
    out: dict[Pair, Counter[int]] = {}
    for pair, found in loadouts(store).items():
        out[pair] = Counter(r.player for r in found)
    return out


def rank_on_map(
    on_map: Counter[str], last_on: Counter[str], last: Counter[str]
) -> list[tuple[str, int]]:
    recent = last_on or last
    return sorted(on_map.items(), key=lambda kv: (-recent[kv[0]], -kv[1], kv[0]))


def _played(store: Store, s: Slice, player: int) -> list[Mapped]:
    return [
        Mapped(g.map, seat.agent)
        for g in games_in(store, s.on(None))
        for seat in seats(store).get((g.game, s.team), ())
        if seat.player == player
    ]


def _agents(played: list[Mapped], map_name: str | None) -> list[tuple[str, int]]:
    def count(found: list[Mapped], name: str | None = None) -> Counter[str]:
        return Counter(m.agent for m in found if m.agent and name in {None, m.map})

    if not map_name:
        return ranked(count(played))
    last = played[-LAST_MAPS:]
    return rank_on_map(count(played, map_name), count(last, map_name), count(last))


def _seats(store: Store, s: Slice) -> dict[int, list[Played]]:
    found: dict[int, list[Played]] = defaultdict(list)
    for g in games_in(store, s):
        for seat in seats(store).get((g.game, s.team), ()):
            found[seat.player].append(Played(seat, g.winner == s.team))
    return found


def _rates(played: list[Played], agents: list[tuple[str, int]], maps: int) -> list[AgentRate]:
    return [
        AgentRate(
            agent=agent,
            games=Share(count=n, total=maps),
            won=Share(count=sum(p.won for p in on), total=n),
            kills=sum(p.seat.kills for p in on),
            deaths=sum(p.seat.deaths for p in on),
        )
        for agent, n in agents
        for on in [[p for p in played if p.seat.agent == agent]]
    ]


def _totals(found: dict[int, list[Played]]) -> dict[int, Totals]:
    return {
        player: Totals(
            maps=len(played),
            kills=sum(p.seat.kills for p in played),
            deaths=sum(p.seat.deaths for p in played),
            assists=sum(p.seat.assists for p in played),
            orbs=sum(p.seat.orbs for p in played),
        )
        for player, played in found.items()
    }


class Squad:
    def __init__(self, store: Store, s: Slice) -> None:
        self.store, self.s = store, s
        self.names = lineup(store, s)
        self.team_maps = len(games_in(store, s))
        self.rounds = own(store, player_rounds, s)
        self.seats = _seats(store, s)
        self.totals = _totals(self.seats)
        self.guns = own(store, weapon_kills, s)

    def weapon_kills(self, player: int) -> list[WeaponKills]:
        kills = self.totals[player].kills
        found = Counter({gun: n for (p, gun), n in self.guns.items() if p == player})
        found[ABILITY] = kills - found.total()
        return [
            WeaponKills(weapon=gun, kills=Share(count=n, total=kills))
            for gun, n in ranked(found)
            if n > 0
        ]

    def assists(self) -> list[AssistPair]:
        names = self.names
        return [
            AssistPair(
                killer=names[killer],
                assister=names[assister],
                kills=Share(count=n, total=self.totals[killer].kills),
            )
            for (killer, assister), n in sorted(own(self.store, assists, self.s).items())
            if killer in names and assister in names
        ]

    def player(self, player: int) -> Player | None:
        s, played = self.s, _played(self.store, self.s, player)
        n = sum(s.map in {None, m.map} for m in played)
        if not n:
            return None
        rounds = self.rounds[player]
        stood = None if s.map else traits.operator_survival(self.store, s, player)
        f = fights.build(self.store, s, player)
        maps = sum(m.won.total for m in f.maps) if f else 0
        return Player(
            name=self.names[player],
            played=Share(count=n, total=self.team_maps),
            agents=_rates(self.seats[player], _agents(played, s.map), n),
            totals=self.totals[player],
            rounds=rounds,
            lurks=lurk.build(self.store, s, player),
            operator_survival=stood[0] if stood else None,
            league_operator_survival=stood[1] if stood else None,
            fights=f.fights if f else None,
            sides=f.sides if f else [],
            maps=f.maps if f else [],
            guns=f.guns if f else [],
            weapon_kills=self.weapon_kills(player),
            trades=f.trades if f else [],
            big_rounds=f.big_rounds if f else None,
            utility=utility_use.of_player(self.store, s, player, maps),
        )


def build(store: Store, s: Slice) -> PlayersOut | None:
    squad = Squad(store, s)
    if not squad.team_maps:
        return None
    five, last = next_agents.build(store, s.team, s.map) if s.map else ([], None)
    return PlayersOut(
        players=sorted(
            filter(None, map(squad.player, squad.names)), key=lambda p: (-p.played.count, p.name)
        ),
        assists=squad.assists(),
        gun_wins=fights.gun_wins(store, s),
        utility=utility_use.whole_team(store, s),
        next_five=five,
        next_last=last,
    )
