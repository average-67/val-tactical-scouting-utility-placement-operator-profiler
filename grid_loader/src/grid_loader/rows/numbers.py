from collections import defaultdict
from typing import TYPE_CHECKING, NamedTuple

if TYPE_CHECKING:
    from collections.abc import Iterable, Mapping

type Saved = tuple[str, str, int]

GAMES, TEAMS, PLAYERS = "game", "team", "player"
MAPS, AGENTS, ABILITIES, WEAPONS = "map", "agent", "ability", "weapon"
KINDS = (GAMES, TEAMS, PLAYERS, MAPS, AGENTS, ABILITIES, WEAPONS)
HACKATHON_MATCH = "hackathon match"


class Ids(NamedTuple):
    games: dict[str, int]
    teams: dict[str, int]
    players: dict[str, int]
    maps: dict[str, int]
    agents: dict[str, int]
    abilities: dict[str, int]
    weapons: dict[str, int]


class Numbers:
    def __init__(self, saved: Iterable[Saved] = ()) -> None:
        self.by_kind: dict[str, dict[str, int]] = defaultdict(dict)
        for kind, grid_id, number in saved:
            self.by_kind[kind][grid_id] = number
        self.saved = {kind: dict(known) for kind, known in self.by_kind.items()}

    def assign(self, kind: str, groups: Mapping[str, str]) -> dict[str, int]:
        known = self.by_kind[kind]
        newest = max(known.values(), default=0)
        members: dict[str, list[str]] = defaultdict(list)
        for grid_id, group in groups.items():
            members[group].append(grid_id)
        found: dict[str, int] = {}
        taken: set[int] = set()
        for group in sorted(members, key=lambda g: min(members[g])):
            numbers = {known[x] for x in members[group] if x in known}
            if numbers and (number := min(numbers)) not in taken:
                found[group] = number
                taken.add(number)
        unknown = sorted(members.keys() - found.keys())
        found |= {group: number for number, group in enumerate(unknown, newest + 1)}
        known |= {grid_id: found[group] for grid_id, group in groups.items()}
        return known

    def remember(self, kind: str, grid_ids: Iterable[str]) -> None:
        self.by_kind[kind] |= dict.fromkeys(grid_ids, 0)

    def unsaved(self) -> list[Saved]:
        return [
            (kind, grid_id, number)
            for kind, known in self.by_kind.items()
            for grid_id, number in known.items()
            if self.saved.get(kind, {}).get(grid_id) != number
        ]

    def ids(self) -> Ids:
        return Ids(*(self.by_kind[kind] for kind in KINDS))
