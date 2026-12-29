# Which agents a team's five take on a map: the ones of its last time there. A learned model with
# the players', the team's and the league's shares was right less often, so there is none; a map
# the team has not played gets no call.

from collections import Counter, defaultdict
from functools import cache
from itertools import groupby, permutations
from operator import attrgetter
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.evidence import Share
from val_scout.core.order import ranked
from val_scout.dao.build_reads import kept as kept_reads
from val_scout.dao.run_cache import per_run
from val_scout.schemas.common import LastTime
from val_scout.schemas.players import NextAgent
from val_scout.services import rows

if TYPE_CHECKING:
    from collections.abc import Collection, Iterable, Iterator
    from datetime import datetime

    from sqlalchemy import Connection

FIVE = 5
NAMED = 3  # agents named for a player, most likely first
RECENT_DAYS = 21  # a five older than this is right far less often


class Lineup(NamedTuple):
    game: str
    series: str
    team: str
    number: int
    map: str
    at: datetime
    agents: dict[str, str]  # player -> agent
    won: bool | None = None


class AgentBook:
    def __init__(self) -> None:
        self.last: dict[tuple[str, str], Lineup] = {}  # team, map -> its latest five
        self.fives = defaultdict[tuple[str, str], Counter[str]](Counter)  # team, map -> fives
        self.lineup: dict[str, Lineup] = {}  # team -> its latest map
        self.on = defaultdict[tuple[str, str], Counter[str]](Counter)  # player, map -> agents
        self.own = defaultdict[str, Counter[str]](Counter)  # player -> agents

    def add(self, one: Lineup) -> None:
        self.last[one.team, one.map] = one
        self.fives[one.team, one.map][" ".join(sorted(one.agents.values()))] += 1
        self.lineup[one.team] = one
        for player, agent in one.agents.items():
            self.on[player, one.map][agent] += 1
            self.own[player][agent] += 1

    # player -> agent; a new player takes the agent left over, more than one the split they have
    # played most. Empty when the team has no full line-up on the map yet.
    def call(self, team: str, players: Collection[str], map_name: str) -> dict[str, str]:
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

    # the team's last time on the map, as seen from the day of `now`
    def last_time(self, now: Lineup, map_name: str) -> LastTime | None:
        if not (there := self.last.get((now.team, map_name))):
            return None
        days = (now.at.date() - there.at.date()).days
        return LastTime(days=days, won=there.won, recent=days <= RECENT_DAYS)

    # up to `NAMED` agents that are not in `gone`: the one called, then what he has played most
    def names(self, player: str, map_name: str, called: str, gone: Collection[str]) -> list[str]:
        most = ranked(self.on[player, map_name]) + ranked(self.own[player])
        found = [called, *(agent for agent, _ in most)]
        return [a for a in dict.fromkeys(found) if a not in gone][:NAMED]


# each line-up with what the days before it held
def walk(found: Iterable[Lineup]) -> Iterator[tuple[Lineup, AgentBook]]:
    out = AgentBook()
    for _, day in groupby(found, key=lambda x: x.at.date()):
        batch = list(day)
        for one in batch:
            yield one, out
        for one in batch:
            out.add(one)


# full line-ups with every agent known, by start time
def lineups(conn: Connection) -> list[Lineup]:
    out = []
    found = kept_reads.dated_rosters(conn, rows.units(conn))
    for (game, team), players in groupby(found, key=attrgetter("game_id", "team_id")):
        those = list(players)
        agents = {r.player_id: r.agent for r in those if r.agent}
        if len(agents) == FIVE:
            r = those[0]
            out.append(
                Lineup(
                    game, r.series_id, team, r.game_number or 0, r.map, r.started_at, agents, r.won
                )
            )
    return out


@per_run
@cache
def book(conn: Connection) -> AgentBook:
    out = AgentBook()
    for one in lineups(conn):
        out.add(one)
    return out


# the five players of the team's latest map, on this map next, and the team's last time here
def build(conn: Connection, team: str, map_name: str) -> tuple[list[NextAgent], LastTime | None]:
    found, names = book(conn), rows.handles(conn)
    if not (now := found.lineup.get(team)):
        return [], None
    out = []
    for player, agent in found.call(team, sorted(now.agents), map_name).items():
        if player not in names:
            return [], None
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
