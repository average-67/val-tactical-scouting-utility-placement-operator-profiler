from collections import Counter, defaultdict
from itertools import groupby, permutations
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.numbers.evidence import Share
from val_scout.core.numbers.order import ranked
from val_scout.dao.reads.games import games, handles, seats
from val_scout.dao.store import kept
from val_scout.schemas.common import LastTime
from val_scout.schemas.players import NextAgent

if TYPE_CHECKING:
    from collections.abc import Collection, Iterable, Iterator
    from datetime import datetime

    from val_scout.dao.store import Store

FIVE = 5
NAMED = 3
RECENT_DAYS = 21


class Lineup(NamedTuple):
    game: int
    series: int
    team: str
    number: int
    map: str
    at: datetime
    agents: dict[int, str]
    won: bool | None = None


class AgentBook:
    def __init__(self) -> None:
        self.last: dict[tuple[str, str], Lineup] = {}
        self.fives = defaultdict[tuple[str, str], Counter[str]](Counter)
        self.lineup: dict[str, Lineup] = {}
        self.on = defaultdict[tuple[int, str], Counter[str]](Counter)
        self.own = defaultdict[int, Counter[str]](Counter)

    def add(self, one: Lineup) -> None:
        self.last[one.team, one.map] = one
        self.fives[one.team, one.map][" ".join(sorted(one.agents.values()))] += 1
        self.lineup[one.team] = one
        for player, agent in one.agents.items():
            self.on[player, one.map][agent] += 1
            self.own[player][agent] += 1

    def call(self, team: str, players: Collection[int], map_name: str) -> dict[int, str]:
        if not (there := self.last.get((team, map_name))):
            return {}
        last = there.agents
        out = {p: last[p] for p in players if p in last}
        new = sorted(p for p in players if p not in last)
        left = sorted(a for p, a in last.items() if p not in out)

        def played(split: tuple[str, ...]) -> tuple[int, int]:
            pairs = list(zip(new, split, strict=True))
            return (
                sum(self.on[p, map_name][a] for p, a in pairs),
                sum(self.own[p][a] for p, a in pairs),
            )

        return out | dict(zip(new, max(permutations(left), key=played), strict=True))

    def last_time(self, now: Lineup, map_name: str) -> LastTime | None:
        if not (there := self.last.get((now.team, map_name))):
            return None
        days = (now.at.date() - there.at.date()).days
        return LastTime(days=days, won=there.won, recent=days <= RECENT_DAYS)

    def names(self, player: int, map_name: str, called: str, gone: Collection[str]) -> list[str]:
        most = ranked(self.on[player, map_name]) + ranked(self.own[player])
        found = [called, *(agent for agent, _ in most)]
        return [a for a in dict.fromkeys(found) if a not in gone][:NAMED]


def walk(found: Iterable[Lineup]) -> Iterator[tuple[Lineup, AgentBook]]:
    out = AgentBook()
    for _, day in groupby(found, key=lambda x: x.at.date()):
        batch = list(day)
        for one in batch:
            yield one, out
        for one in batch:
            out.add(one)


def lineups(store: Store) -> list[Lineup]:
    out = []
    for g in games(store):
        for team in sorted(g.teams):
            agents = {s.player: s.agent for s in seats(store).get((g.game, team), ()) if s.agent}
            if len(agents) == FIVE:
                won = g.winner == team
                out.append(
                    Lineup(g.game, g.series, team, g.game_number, g.map, g.started_at, agents, won)
                )
    return out


@kept
def book(store: Store) -> AgentBook:
    out = AgentBook()
    for one in lineups(store):
        out.add(one)
    return out


def build(store: Store, team: str, map_name: str) -> tuple[list[NextAgent], LastTime | None]:
    found, names = book(store), handles(store)
    if not (now := found.lineup.get(team)):
        return [], None
    out = []
    for player, agent in found.call(team, sorted(now.agents), map_name).items():
        before = found.on[player, map_name]
        out.append(
            NextAgent(
                player=names[player],
                agent=agent,
                second=next(iter(found.names(player, map_name, agent, [])[1:]), None),
                before=Share(count=before[agent], total=before.total()),
            )
        )
    return sorted(out, key=lambda x: x.player.lower()), found.last_time(now, map_name)
