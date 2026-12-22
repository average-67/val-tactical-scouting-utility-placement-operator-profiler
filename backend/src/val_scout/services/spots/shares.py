import heapq
from collections import Counter, defaultdict
from dataclasses import dataclass, field
from typing import TYPE_CHECKING

from val_scout.services.spots.cluster import Hits, RoundKey, memo

if TYPE_CHECKING:
    from collections.abc import Collection, Iterable, Mapping, Sequence

    from val_scout.services.spots.cluster import Base

EVIDENCE = 40  # rounds listed behind a spot
SORT_UNDER = 400


# the games each team played on the map, on any agent
def games_of(base: list[Base], team: str) -> set[str]:
    def build() -> dict[str, set[str]]:
        out: dict[str, set[str]] = defaultdict(set)
        for b in base:
            out[b.team_id].add(b.game_id)
        return out

    return memo(base, "games", build).get(team, set())


def played_index(base: list[Base], side: str) -> dict[str, AgentRounds]:
    return memo(base, f"played:{side}", lambda: played_by_agent(base, side))


class Rounds:
    def __init__(self, counts: Counter[RoundKey]) -> None:
        self.counts = counts
        self.total = counts.total()
        self.games = len({(g, t) for g, _, t in counts})
        self.multi = self.total > len(counts)  # a round played twice counts twice

    def count(self, key: RoundKey) -> int:
        return self.counts.get(key, 0)

    # each key once per time it was played
    def hits(self, keys: Iterable[RoundKey]) -> list[RoundKey]:
        return _repeated(self.counts.keys() & keys, self.counts, multi=self.multi)


# One agent's rounds on a side over every team; a team's own rounds, or the league's, are
# read from it without copying (the games of a team are the distinct maps it played on the agent).
@dataclass(slots=True)
class AgentRounds:
    counts: Counter[RoundKey] = field(default_factory=Counter)
    by_team: dict[str, dict[RoundKey, int]] = field(default_factory=dict)  # the same, per team
    total: Counter[str] = field(default_factory=Counter)
    games: dict[str, set[str]] = field(default_factory=lambda: defaultdict(set))
    by_game: dict[str, Counter[str]] = field(default_factory=lambda: defaultdict(Counter))
    multi: bool = False

    def add(self, key: RoundKey) -> None:
        n = self.counts[key] = self.counts[key] + 1
        self.multi |= n > 1
        mine = self.by_team.setdefault(key[2], {})
        mine[key] = n
        self.total[key[2]] += 1
        self.games[key[2]].add(key[0])
        self.by_game[key[0]][key[2]] += 1


class TeamRounds:
    def __init__(self, found: AgentRounds, team: str) -> None:
        self.found, self.team = found, team
        self.total = found.total[team]
        self.games = len(found.games.get(team, ()))

    def count(self, key: RoundKey) -> int:
        return self.found.counts.get(key, 0) if key[2] == self.team else 0

    def hits(self, keys: Iterable[RoundKey]) -> list[RoundKey]:
        theirs = self.found.by_team.get(self.team, {})
        return _repeated(theirs.keys() & keys, self.found.counts, multi=self.found.multi)


# the league beside a team: every round but those of the games the team `played`, both sides
class LeagueRounds:
    def __init__(self, found: AgentRounds, played: Collection[str]) -> None:
        self.found, self.played = found, played
        met = [found.by_game[g] for g in played if g in found.by_game]
        self.total = found.total.total() - sum(c.total() for c in met)
        self.games = sum(map(len, found.by_game.values())) - sum(map(len, met))

    def count(self, key: RoundKey) -> int:
        return 0 if key[0] in self.played else self.found.counts.get(key, 0)

    def hits(self, keys: Iterable[RoundKey]) -> list[RoundKey]:
        found = {k for k in self.found.counts.keys() & keys if k[0] not in self.played}
        return _repeated(found, self.found.counts, multi=self.found.multi)


# the matched keys, each repeated by the times it was played (once, but for a round played twice)
def _repeated(
    found: set[RoundKey], counts: Mapping[RoundKey, int], *, multi: bool
) -> list[RoundKey]:
    if not multi:
        return list(found)
    out: list[RoundKey] = []
    for key in found:
        out += [key] * counts[key]
    return out


def played_by_agent(base: Iterable[Base], side: str) -> dict[str, AgentRounds]:
    out: dict[str, AgentRounds] = defaultdict(AgentRounds)
    for b in base:
        if b.side == side:
            out[b.agent].add((b.game_id, b.round, b.team_id))
    return out


def by_spot(hits: Iterable[tuple[int, str, int, str]]) -> Hits:
    out: Hits = defaultdict(set)
    for idx, game, rnd, team in hits:
        out[idx].add((game, rnd, team))
    return out


# Hits outside the agent's played rounds do not count for either team or league; each spot walks
# its own hits, not the agent's whole base.
def shares(
    agents: list[str], hits: set[tuple[int, str, int, str]], base: Iterable[Base]
) -> list[dict]:
    played: dict[str, Counter[RoundKey]] = defaultdict(Counter)
    for b in base:
        played[b.agent][b.game_id, b.round, b.team_id] += 1
    return shares_of(agents, by_spot(hits), [Rounds(played.get(a, Counter())) for a in agents])


def shares_of(
    agents: list[str], hits: Hits, rounds: Sequence[Rounds | TeamRounds | LeagueRounds]
) -> list[dict]:
    out = []
    for idx in range(len(agents)):
        played = rounds[idx]
        hit = played.hits(hits.get(idx, ()))
        # a short list sorts faster than the heap picks from it
        evidence = (
            sorted((g, r) for g, r, _ in hit)[:EVIDENCE]
            if len(hit) <= SORT_UNDER
            else heapq.nsmallest(EVIDENCE, ((g, r) for g, r, _ in hit))
        )
        out.append(
            {
                "rounds": {"count": len(hit), "total": played.total},
                "games": {
                    "count": len({(g, t) for g, _, t in hit}),
                    "total": played.games,
                },
                "evidence": evidence,
            }
        )
    return out
