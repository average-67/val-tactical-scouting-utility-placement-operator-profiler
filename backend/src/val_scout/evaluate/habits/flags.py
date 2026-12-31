from collections import Counter, defaultdict
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.agents.counters import FLAG_SHARE, MIN_ROUNDS
from val_scout.core.rules import FLAG_AGENT_TEST, FLAG_HOLD_TEST
from val_scout.dao.reads.evaluation import held_by_side, worn
from val_scout.evaluate.base.bootstrap import resampled
from val_scout.evaluate.base.family import settle
from val_scout.evaluate.base.notes import feature_note, repeat_note
from val_scout.evaluate.base.study import Study
from val_scout.evaluate.base.walk import by_event
from val_scout.schemas.checks.evaluation import FeatureNote
from val_scout.schemas.enums import HabitTest, Weapon

if TYPE_CHECKING:
    from collections.abc import Iterable, Mapping
    from datetime import datetime

    from val_scout.dao.reads.evaluation import Unit
    from val_scout.dao.store import Store

HOLD_LABEL = (
    "Operator hold flag: a side the team held an Operator on in 30%+ of 8+ earlier rounds, its "
    "hold share at the next event against the league's on that side (rounds)"
)
AGENT_LABEL = (
    "Operator agent flag: an agent whose players held 30%+ of 8+ earlier Operator rounds, its "
    "share of the team's Operator rounds at the next event against the league's (rounds)"
)


class Game(NamedTuple):
    game: int
    series: int
    event: str
    at: datetime
    team: str
    group: str
    n: int
    parts: Mapping[str, int]


class Tally:
    def __init__(self) -> None:
        self.n: dict[tuple, int] = defaultdict(int)
        self.x: dict[tuple, int] = defaultdict(int)

    def add(self, g: Game, *, by_team: bool) -> None:
        head = (g.team, g.group) if by_team else (g.group,)
        self.n[head] += g.n
        for line, x in g.parts.items():
            self.x[*head, line] += x


def _flagged(history: Tally, team: str, group: str, share: float, least: int) -> list[str]:
    n = history.n[team, group]
    if n < least:
        return []
    return sorted(
        key[2] for key, x in history.x.items() if key[:2] == (team, group) and x / n >= share
    )


def later_use(games: Iterable[Game], share: float, least: int, key: str, label: str) -> FeatureNote:
    ordered = sorted(games, key=lambda o: (o.at, o.game, o.team, o.group))
    history = Tally()
    scores: dict[int, tuple[int, int, float]] = defaultdict(lambda: (0, 0, 0.0))
    units: set[tuple[str, str, str]] = set()
    for earlier, event in by_event(ordered):
        for g in earlier:
            history.add(g, by_team=True)
        league, own = Tally(), Tally()
        for g in event:
            league.add(g, by_team=False)
            own.add(g, by_team=True)
        for g in event:
            others = league.n[g.group,] - own.n[g.team, g.group]
            for line in _flagged(history, g.team, g.group, share, least):
                if others <= 0:
                    continue
                rate = (league.x[g.group, line] - own.x[g.team, g.group, line]) / others
                x, n, expected = scores[g.series]
                scores[g.series] = (x + g.parts.get(line, 0), n + g.n, expected + g.n * rate)
                units.add((g.team, g.group, line))

    def gain(found: list[tuple[int, int, float]]) -> float:
        return (sum(w for w, _, _ in found) - sum(e for *_, e in found)) / sum(
            k for _, k, _ in found
        )

    x, n = (sum(s[i] for s in scores.values()) for i in (0, 1))
    expected = round(sum(s[2] for s in scores.values()))
    note = repeat_note(
        HabitTest.share_gain,
        resampled(scores, gain).with_counts((x, n, expected, n)),
        teams=len(units),
    )
    return feature_note(note, key, label)


def _game(u: Unit, group: str, rounds: int, parts: Mapping[str, int]) -> Game:
    return Game(u.game, u.series, u.event, u.at, u.team, group, rounds, parts)


class Flags(Study[list[FeatureNote]]):
    name = "flags"

    def run(self, store: Store) -> list[FeatureNote]:
        hold = [
            _game(unit, side, rounds, {"held": held})
            for unit, side, (held, rounds) in held_by_side(store, Weapon.operator)
        ]
        rounds_held: Counter[tuple[int, str]] = Counter()
        for g in hold:
            rounds_held[g.game, g.team] += g.parts["held"]
        agents: dict[Unit, Counter[str]] = defaultdict(Counter)
        for w in worn(store, Weapon.operator):
            agents[w.unit][w.agent] += w.held
        by_agent = [
            _game(unit, "", rounds_held[unit.pair], {agent: n for agent, n in found.items() if n})
            for unit, found in agents.items()
            if found.total()
        ]
        return settle(
            [
                later_use(hold, FLAG_SHARE, MIN_ROUNDS, FLAG_HOLD_TEST, HOLD_LABEL),
                later_use(by_agent, FLAG_SHARE, MIN_ROUNDS, FLAG_AGENT_TEST, AGENT_LABEL),
            ]
        )
