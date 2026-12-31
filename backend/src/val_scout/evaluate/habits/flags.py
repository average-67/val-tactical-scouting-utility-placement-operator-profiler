from collections import Counter, defaultdict
from operator import attrgetter
from types import MappingProxyType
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
    from collections.abc import Callable, Iterable, Mapping
    from datetime import datetime

    from val_scout.dao.reads.evaluation import Unit
    from val_scout.dao.store import Store

HOLD_LABEL = (
    "Operator hold flag: a side the team held an Operator on in 30%+ of 8+ earlier rounds, its "
    "hold share in its next series against all teams' on that side before it (rounds)"
)
AGENT_LABEL = (
    "Operator agent flag: an agent whose players held 30%+ of 8+ earlier Operator rounds, its "
    "share of the team's Operator rounds in its next series, "
    "against that agent's part of all teams' hold rates of the agents the team picked (rounds)"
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
    worn: Mapping[str, tuple[int, int]] = MappingProxyType({})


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


class Holds:
    def __init__(self) -> None:
        self.all = Tally()
        self.agents: dict[str, list[int]] = defaultdict(lambda: [0, 0])

    def add(self, g: Game) -> None:
        self.all.add(g, by_team=False)
        for agent, (held, rounds) in g.worn.items():
            self.agents[agent][0] += held
            self.agents[agent][1] += rounds

    def side(self, g: Game, line: str) -> float | None:
        n = self.all.n.get((g.group,), 0)
        return self.all.x.get((g.group, line), 0) / n if n else None

    def agent(self, g: Game, line: str) -> float | None:
        rates = {a: x / n for a in g.worn if (x := self.agents[a][0], n := self.agents[a][1])[1]}
        total = sum(rates.values())
        return rates.get(line, 0) / total if total else None


def later_use(
    games: Iterable[Game],
    expected: Callable[[Holds, Game, str], float | None],
    key: str,
    label: str,
) -> FeatureNote:
    ordered = sorted(games, key=lambda o: (o.at, o.game, o.team, o.group))
    history, others = Tally(), Holds()
    scores: dict[int, tuple[int, int, float]] = defaultdict(lambda: (0, 0, 0.0))
    units: set[tuple[str, str, str]] = set()
    for earlier, series in by_event(ordered, attrgetter("series")):
        for g in earlier:
            history.add(g, by_team=True)
            others.add(g)
        for g in series:
            for line in _flagged(history, g.team, g.group, FLAG_SHARE, MIN_ROUNDS):
                rate = expected(others, g, line)
                if rate is None:
                    continue
                x, n, guess = scores[g.series]
                scores[g.series] = (x + g.parts.get(line, 0), n + g.n, guess + g.n * rate)
                units.add((g.team, g.group, line))

    def gain(found: list[tuple[int, int, float]]) -> float:
        return (sum(w for w, _, _ in found) - sum(e for *_, e in found)) / sum(
            k for _, k, _ in found
        )

    x, n = (sum(s[i] for s in scores.values()) for i in (0, 1))
    guess = round(sum(s[2] for s in scores.values()))
    note = repeat_note(
        HabitTest.share_gain,
        resampled(scores, gain).with_counts((x, n, guess, n)),
        teams=len(units),
    )
    return feature_note(note, key, label)


def _game(
    u: Unit,
    group: str,
    rounds: int,
    parts: Mapping[str, int],
    shares: Mapping[str, tuple[int, int]] = MappingProxyType({}),
) -> Game:
    return Game(u.game, u.series, u.event, u.at, u.team, group, rounds, parts, shares)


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
        agents: dict[Unit, dict[str, tuple[int, int]]] = defaultdict(dict)
        for w in worn(store, Weapon.operator):
            held, rounds = agents[w.unit].get(w.agent, (0, 0))
            agents[w.unit][w.agent] = (held + w.held, rounds + w.rounds)
        by_agent = [
            _game(
                unit,
                "",
                rounds_held[unit.pair],
                {agent: held for agent, (held, _) in found.items() if held},
                found,
            )
            for unit, found in agents.items()
        ]
        return settle(
            [
                later_use(hold, Holds.side, FLAG_HOLD_TEST, HOLD_LABEL),
                later_use(by_agent, Holds.agent, FLAG_AGENT_TEST, AGENT_LABEL),
            ]
        )
