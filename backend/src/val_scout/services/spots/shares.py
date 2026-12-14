import heapq
from collections import Counter, defaultdict
from dataclasses import dataclass, field
from typing import TYPE_CHECKING

from val_scout.services.spots.cluster import memo

if TYPE_CHECKING:
    from collections.abc import Callable, Iterable, Sequence

    from val_scout.services.spots.cluster import Base

EVIDENCE = 40  # rounds listed behind a spot


def played_index(base: list[Base], side: str) -> dict[str, AgentRounds]:
    return memo(base, f"played:{side}", lambda: played_by_agent(base, side))


type RoundKey = tuple[str, int, str]  # game, round, team


# What `shares` reads of one agent's played rounds.
class Rounds:
    def __init__(self, counts: Counter[RoundKey]) -> None:
        self.counts = counts
        self.total = counts.total()
        self.games = len({(g, t) for g, _, t in counts})

    def count(self, key: RoundKey) -> int:
        return self.counts.get(key, 0)

    # each key once per time it was played
    def hits(self, keys: Iterable[RoundKey]) -> list[RoundKey]:
        return _repeated(keys, self.counts.get)


# One agent's rounds on a side over every team; a team's own rounds, or every other team's, are
# read from it without copying (the games of a team are the distinct maps it played).
@dataclass(slots=True)
class AgentRounds:
    counts: Counter[RoundKey] = field(default_factory=Counter)
    total: Counter[str] = field(default_factory=Counter)
    games: dict[str, set[str]] = field(default_factory=lambda: defaultdict(set))

    def add(self, key: RoundKey) -> None:
        self.counts[key] += 1
        self.total[key[2]] += 1
        self.games[key[2]].add(key[0])


class TeamRounds:
    def __init__(self, found: AgentRounds, team: str, *, own: bool) -> None:
        self.found, self.team, self.own = found, team, own
        mine = found.total[team]
        mine_games = len(found.games.get(team, ()))
        self.total = mine if own else found.total.total() - mine
        self.games = mine_games if own else sum(map(len, found.games.values())) - mine_games

    def count(self, key: RoundKey) -> int:
        return self.found.counts.get(key, 0) if (key[2] == self.team) == self.own else 0

    def hits(self, keys: Iterable[RoundKey]) -> list[RoundKey]:
        team, own = self.team, self.own
        return _repeated((k for k in keys if (k[2] == team) == own), self.found.counts.get)


# `count`'s repeats for many keys without a call per key: this runs once per spot hit
def _repeated(keys: Iterable[RoundKey], count: Callable[[RoundKey, int], int]) -> list[RoundKey]:
    out: list[RoundKey] = []
    for key in keys:
        if n := count(key, 0):
            out += [key] * n
    return out


def played_by_agent(base: Iterable[Base], side: str) -> dict[str, AgentRounds]:
    out: dict[str, AgentRounds] = defaultdict(AgentRounds)
    for b in base:
        if b.side == side:
            out[b.agent].add((b.game_id, b.round, b.team_id))
    return out


# Hits outside the agent's played rounds do not count for either team or league; each spot walks
# its own hits, not the agent's whole base.
def shares(
    agents: list[str], hits: set[tuple[int, str, int, str]], base: Iterable[Base]
) -> list[dict]:
    played: dict[str, Counter[RoundKey]] = defaultdict(Counter)
    for b in base:
        played[b.agent][b.game_id, b.round, b.team_id] += 1
    return shares_of(agents, hits, [Rounds(played.get(a, Counter())) for a in agents])


def shares_of(
    agents: list[str], hits: set[tuple[int, str, int, str]], rounds: Sequence[Rounds | TeamRounds]
) -> list[dict]:
    by_spot: dict[int, list[RoundKey]] = defaultdict(list)
    for idx, game, rnd, team in hits:
        by_spot[idx].append((game, rnd, team))
    out = []
    for idx in range(len(agents)):
        played = rounds[idx]
        hit = played.hits(by_spot.get(idx, ()))
        out.append(
            {
                "rounds": {"x": len(hit), "n": played.total, "unit": "rounds"},
                "games": {
                    "x": len({(g, t) for g, _, t in hit}),
                    "n": played.games,
                    "unit": "maps",
                },
                "evidence": heapq.nsmallest(EVIDENCE, ((g, r) for g, r, _ in hit)),
            }
        )
    return out
