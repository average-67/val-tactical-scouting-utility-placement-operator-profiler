from collections import Counter
from dataclasses import dataclass, field
from typing import TYPE_CHECKING, Any, NamedTuple

if TYPE_CHECKING:
    from datetime import datetime

type Json = dict[str, Any]
type Numbers = dict[str, Any]
type Assists = Counter[tuple[str, str]]


class VetoStep(NamedTuple):
    number: int
    action: str
    team: str | None
    map: str


class RoundTeam(NamedTuple):
    side: str | None
    is_winner: bool | None


@dataclass(slots=True)
class Loadout:
    items: list[str]
    items_before: list[str]
    credits_before: int | None
    credits_after: int
    worth: int
    has_used_ultimate: bool | None = None
    unused: dict[str, int] = field(default_factory=dict)


class RoundNumbers(NamedTuple):
    kills: int
    deaths: int
    assists: int
    head_hits: int
    damage_dealt: int | None
    damage_taken: int | None
    orbs: int
    has_first_kill: bool | None
    has_planted: bool
    has_defused: bool
    has_survived: bool | None


class PlayerRound(NamedTuple):
    player: str
    numbers: RoundNumbers
    weapons: dict[str, int]
    loadout: Loadout | None = None


@dataclass(slots=True)
class Round:
    number: int
    teams: dict[str, RoundTeam]
    players: list[PlayerRound]
    win_type: str | None = None
    is_after_timeout: bool | None = None
    decided_at: float | None = None
    ended_at: float | None = None


@dataclass(slots=True)
class Team:
    grid_id: str
    name: str | None
    side: str | None
    is_winner: bool
    rounds_won: int
    numbers: Numbers = field(default_factory=dict)
    stats: str | None = None


@dataclass(slots=True)
class Player:
    grid_id: str
    team: str
    name: str | None
    agent: str | None
    numbers: Numbers = field(default_factory=dict)
    stats: str | None = None


@dataclass(slots=True)
class Game:
    grid_id: str
    match: str
    number: int
    event: str
    stage: str | None
    map: str
    patch: str | None
    started_at: datetime
    is_hackathon: bool
    teams: list[Team]
    players: list[Player] = field(default_factory=list)
    best_of: int | None = None
    seconds: int | None = None
    rounds: list[Round] = field(default_factory=list)
    assists: Assists = field(default_factory=Counter)

    @property
    def team_ids(self) -> frozenset[str]:
        return frozenset(t.grid_id for t in self.teams)


@dataclass(frozen=True, slots=True)
class Listing:
    event: str
    stage: str | None
    group: str | None
    best_of: int | None
    starts_at: datetime
    teams: tuple[str, ...]


@dataclass(frozen=True, slots=True)
class State:
    is_valid: bool
    is_finished: bool
    scores: dict[str, int]
    names: dict[str, str]
    has_numbers: bool
    games: list[Game]
    vetoes: list[VetoStep]
