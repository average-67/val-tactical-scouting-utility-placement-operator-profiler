from collections import defaultdict
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.numbers.evidence import Share

if TYPE_CHECKING:
    from collections.abc import Collection, Iterable, Mapping, Sequence

    from val_scout.services.spots.cluster import Base, Hits, RoundKey

type Pair = tuple[int, str]


class Rounds:
    __slots__ = ("masks",)

    def __init__(self, masks: Mapping[Pair, int] | None = None) -> None:
        self.masks = masks or {}

    @property
    def total(self) -> int:
        return sum(mask.bit_count() for mask in self.masks.values())

    def per_game(self) -> dict[int, int]:
        return {game: mask.bit_count() for (game, _), mask in self.masks.items()}

    def hits(self, keys: Iterable[RoundKey]) -> list[RoundKey]:
        return [k for k in keys if self.masks.get((k[0], k[2]), 0) >> k[1] & 1]

    def of_team(self, team: str, games: Collection[int]) -> Rounds:
        return Rounds({(g, team): self.masks[g, team] for g in games if (g, team) in self.masks})

    def league(self, without: Collection[int], within: Collection[int] | None = None) -> Rounds:
        return Rounds(
            {
                pair: mask
                for pair, mask in self.masks.items()
                if pair[0] not in without and (within is None or pair[0] in within)
            }
        )


NONE = Rounds()


def games_of(base: Iterable[Base], team: str) -> set[int]:
    return {b.game for b in base if b.team == team}


def played_by_agent(base: Iterable[Base]) -> dict[str, Rounds]:
    masks: dict[str, dict[Pair, int]] = defaultdict(lambda: defaultdict(int))
    for b in base:
        masks[b.agent][b.game, b.team] |= 1 << b.round
    return {agent: Rounds(dict(found)) for agent, found in masks.items()}


def played_index(base: Iterable[Base], side: str) -> dict[str, Rounds]:
    return played_by_agent(b for b in base if b.side == side)


class Shares(NamedTuple):
    rounds: Share
    games: Share


def shares_of(hits: Hits, rounds: Sequence[Rounds]) -> list[Shares]:
    out = []
    for i, played in enumerate(rounds):
        hit = played.hits(hits.get(i, ()))
        out.append(
            Shares(
                rounds=Share(count=len(hit), total=played.total),
                games=Share(count=len({(g, t) for g, _, t in hit}), total=len(played.masks)),
            )
        )
    return out


def shares(agents: Sequence[str], hits: Hits, base: Iterable[Base]) -> list[Shares]:
    played = played_by_agent(base)
    return shares_of(hits, [played.get(agent, NONE) for agent in agents])
