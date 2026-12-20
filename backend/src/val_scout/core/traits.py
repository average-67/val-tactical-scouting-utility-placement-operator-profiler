from collections import defaultdict
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.evidence import Share

if TYPE_CHECKING:
    from collections.abc import Iterable

type Cell = tuple[int, int]  # rounds survived, rounds


class Standing(NamedTuple):
    rate: Share
    league: Share | None


def main_agent(by_agent: dict[str, Cell]) -> str:
    return min(by_agent, key=lambda a: (-by_agent[a][1], a))


def pooled(cells: Iterable[Cell]) -> Cell:
    found = list(cells)
    return sum(x for x, _ in found), sum(n for _, n in found)


class Survival:
    def __init__(self) -> None:
        self.players: dict[str, dict[str, dict[str, Cell]]] = defaultdict(
            lambda: defaultdict(lambda: defaultdict(lambda: (0, 0)))
        )

    def add(self, team: str, player: str, agent: str, survived: int, rounds: int) -> None:
        x, n = self.players[team][player][agent]
        self.players[team][player][agent] = (x + survived, n + rounds)

    def standing(self, team: str, player: str) -> Standing:
        by_agent = self.players[team][player]
        agent = main_agent(by_agent)
        mine = pooled(by_agent.values())
        others = pooled(
            cells.get(agent, (0, 0))
            for t, found in self.players.items()
            if t != team
            for cells in found.values()
        )
        return Standing(
            Share(count=mine[0], total=mine[1]),
            Share(count=others[0], total=others[1]) if others[1] else None,
        )
