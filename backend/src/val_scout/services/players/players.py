from collections import Counter, defaultdict
from dataclasses import replace
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.numbers.evidence import Share
from val_scout.core.numbers.order import ranked
from val_scout.core.windows import ALL
from val_scout.dao.reads.games import handles, seats, window_games
from val_scout.dao.reads.totals import RoundCounts, assists, round_counts, weapon_kills
from val_scout.schemas.players import (
    AgentRate,
    AssistPair,
    DetailPlayer,
    EarlierPlayer,
    EventFights,
    MapFights,
    Multikill,
    Player,
    PlayersOut,
    Totals,
    WeaponKills,
)
from val_scout.services.fights import fights, lurk
from val_scout.services.matches.slices import LINEUP, games_in, lineup, own
from val_scout.services.players import next_agents, traits
from val_scout.services.utility import uses as utility_use

if TYPE_CHECKING:
    from val_scout.dao.reads.games import Seat
    from val_scout.dao.store import Store
    from val_scout.services.matches.slices import Slice

LAST_MAPS = 20
ABILITY = "ability"


class Played(NamedTuple):
    seat: Seat
    counts: RoundCounts
    map: str
    event: str
    won: bool
    detail: bool


class Mapped(NamedTuple):
    map: str
    agent: str | None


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
    counted = round_counts(store)
    for g in games_in(store, s):
        for seat in seats(store).get((g.game, s.team), ()):
            counts = counted.get((g.game, s.team), {}).get(seat.player, RoundCounts())
            found[seat.player].append(
                Played(seat, counts, g.map, g.event, g.winner == s.team, g.detail)
            )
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


def _totals(played: list[Played]) -> Totals:
    c = RoundCounts(*map(sum, zip(*(p.counts for p in played), strict=True)))
    return Totals(
        maps=len(played),
        kills=sum(p.seat.kills for p in played),
        deaths=sum(p.seat.deaths for p in played),
        assists=sum(p.seat.assists for p in played),
        orbs=sum(p.seat.orbs for p in played),
        rounds=c.rounds,
        survived=Share(count=c.survived, total=c.rounds),
        multikills=[
            Multikill(kills=kills, rounds=Share(count=n, total=c.rounds))
            for kills, n in enumerate((c.kills_2, c.kills_3, c.kills_4, c.kills_5), 2)
        ],
        plants=Share(count=c.plants, total=c.attack_rounds),
        defuses=Share(count=c.defuses, total=c.defense_rounds),
    )


def _events(store: Store, played: list[Played]) -> list[EventFights]:
    by_event: dict[str, list[Played]] = defaultdict(list)
    for p in played:
        by_event[p.event].append(p)
    return [
        EventFights(
            event=event,
            won=Share(count=sum(p.won for p in there), total=len(there)),
            kills=sum(p.seat.kills for p in there),
            deaths=sum(p.seat.deaths for p in there),
            rounds=dealt["rounds"],
            damage=dealt["damage"],
        )
        for event, there in by_event.items()
        for dealt in [fights.tally(store, [p.seat for p in there if p.detail]).c]
    ]


def _most_played(agents: list[str | None]) -> str | None:
    return next((agent for agent, _ in ranked(Counter(filter(None, agents)))), None)


class Squad:
    def __init__(self, store: Store, s: Slice) -> None:
        self.store, self.s = store, s
        self.names = lineup(store, s)
        self.team_maps = len(games_in(store, s))
        self.seats = _seats(store, s)
        self.totals = {player: _totals(played) for player, played in self.seats.items()}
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

    def maps(self, player: int) -> list[MapFights]:
        by_map: dict[str, list[Played]] = defaultdict(list)
        for p in self.seats[player]:
            by_map[p.map].append(p)
        return [
            self._on_map(player, name, by_map[name])
            for name in sorted(by_map, key=lambda m: (-len(by_map[m]), m))
        ]

    def _on_map(self, player: int, name: str, played: list[Played]) -> MapFights:
        agents = ranked(Counter(p.seat.agent for p in played if p.seat.agent))
        agent, maps = agents[0] if agents else (None, 0)
        held = fights.site_held(self.store, self.s.on(name), player)
        return MapFights(
            map=name,
            won=Share(count=sum(p.won for p in played), total=len(played)),
            agent=agent,
            agent_maps=maps,
            kills=sum(p.seat.kills for p in played),
            deaths=sum(p.seat.deaths for p in played),
            site=held[0] if held else None,
            site_rounds=held[1] if held else None,
        )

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

    def detail_five(self) -> list[DetailPlayer]:
        seen = {
            player: agents
            for player, played in self.seats.items()
            if (agents := [p.seat.agent for p in played if p.detail])
        }
        every = handles(self.store)
        five = sorted(seen, key=lambda p: (p not in self.names, -len(seen[p]), every[p]))[:LINEUP]
        mates = {p: every[p] for p in five}
        return [self._detailed(p, seen[p], mates) for p in five]

    def _detailed(
        self, player: int, agents: list[str | None], mates: dict[int, str]
    ) -> DetailPlayer:
        deaths, trades = fights.trades(self.store, self.s, player, mates)
        return DetailPlayer(
            name=mates[player],
            current=player in self.names,
            agent=_most_played(agents),
            deaths=deaths,
            trades=trades,
            utility=utility_use.of_player(self.store, self.s, player, len(agents)),
        )

    def earlier(self) -> list[EarlierPlayer]:
        found: dict[int, dict[str, list[str | None]]] = defaultdict(dict)
        for g in window_games(self.store, self.s.window, self.s.map):
            for team in g.teams if g.detail else ():
                for seat in seats(self.store).get((g.game, team), ()):
                    if seat.player in self.names:
                        played = found[seat.player].pop(team, [])
                        found[seat.player][team] = [*played, seat.agent]
        return [
            EarlierPlayer(
                name=name,
                team=team,
                agent=_most_played(agents),
                utility=utility_use.of_player(
                    self.store, replace(self.s, team=team), player, len(agents)
                ),
            )
            for player, name in self.names.items()
            if player in found and self.s.team not in found[player]
            for team, agents in [list(found[player].items())[-1]]
        ]

    def before(self, player: int) -> list[tuple[str, Played]]:
        games = [
            (team, g, seat)
            for g in window_games(self.store, ALL)
            for team in g.teams
            for seat in seats(self.store).get((g.game, team), ())
            if seat.player == player
        ]
        here = [g.started_at for team, g, _ in games if team == self.s.team]
        past = [x for x in games if x[0] != self.s.team and here and x[1].started_at < min(here)]
        if len(past) < len(here):
            return []
        return [
            (team, Played(seat, RoundCounts(), g.map, g.event, g.winner == team, g.detail))
            for team, g, seat in past
            if self.s.map in {None, g.map}
        ]

    def player(self, player: int) -> Player | None:
        s, played = self.s, _played(self.store, self.s, player)
        n = sum(s.map in {None, m.map} for m in played)
        if not n:
            return None
        stood = None if s.map else traits.operator_survival(self.store, s, player)
        f = fights.build(self.store, s, player)
        past = self.before(player)
        past_maps = [p for _, p in past]
        past_agents = ranked(Counter(p.seat.agent for p in past_maps if p.seat.agent))
        return Player(
            name=self.names[player],
            played=Share(count=n, total=self.team_maps),
            agents=_rates(self.seats[player], _agents(played, s.map), n),
            before=_rates(past_maps, past_agents, len(past_maps)),
            before_teams=list(dict.fromkeys(team for team, _ in reversed(past))),
            totals=self.totals[player],
            lurks=lurk.build(self.store, s, player),
            operator_survival=stood[0] if stood else None,
            league_operator_survival=stood[1] if stood else None,
            fights=f.fights if f else None,
            sides=f.sides if f else [],
            maps=self.maps(player),
            events=_events(self.store, self.seats[player]),
            guns=f.guns if f else [],
            weapon_kills=self.weapon_kills(player),
            clutches=f.clutches if f else [],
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
        detail_five=squad.detail_five(),
        earlier=squad.earlier(),
        assists=squad.assists(),
        gun_wins=fights.gun_wins(store, s),
        utility=utility_use.whole_team(store, s),
        next_five=five,
        next_last=last,
    )
