from collections import defaultdict
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.evidence import Rate
from val_scout.core.rules import TRAIT_LEAST_ROUNDS
from val_scout.schemas.enums import Unit

if TYPE_CHECKING:
    from collections.abc import Iterable

type Cell = tuple[int, int]  # rounds survived, rounds


class Standing(NamedTuple):
    rate: Rate
    league: float | None
    rank: int | None
    of: int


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

    def totals(self) -> dict[tuple[str, str], Cell]:
        return {
            (team, player): pooled(by_agent.values())
            for team, found in self.players.items()
            for player, by_agent in found.items()
        }

    def standing(self, team: str, player: str, *, ranked: bool = True) -> Standing:
        by_agent = self.players[team][player]
        agent = main_agent(by_agent)
        mine = pooled(by_agent.values())
        others = pooled(
            cells.get(agent, (0, 0))
            for t, found in self.players.items()
            if t != team
            for cells in found.values()
        )
        rate = Rate(x=mine[0], n=mine[1], unit=Unit.rounds)
        league = round(others[0] / others[1], 3) if others[1] else None
        if not ranked or mine[1] < TRAIT_LEAST_ROUNDS:
            return Standing(rate, league, None, 0)
        field = sorted(
            (-pooled(c.values())[0] / pooled(c.values())[1], t, p)
            for t, found in self.players.items()
            for p, c in found.items()
            if main_agent(c) == agent and pooled(c.values())[1] >= TRAIT_LEAST_ROUNDS
        )
        return Standing(
            rate, league, 1 + field.index((-mine[0] / mine[1], team, player)), len(field)
        )
