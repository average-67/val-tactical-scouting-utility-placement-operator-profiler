from collections import defaultdict, deque
from operator import attrgetter
from typing import TYPE_CHECKING, NamedTuple

from val_scout.dao.reads.evaluation import worn
from val_scout.evaluate.base.bootstrap import ratio, resampled
from val_scout.evaluate.base.notes import repeat_note
from val_scout.evaluate.base.walk import by_event
from val_scout.schemas.enums import HabitTest, Weapon

PRIOR = 100
LAST_MAPS = 10
SHARE_ROUNDS = 42

if TYPE_CHECKING:
    from collections.abc import Iterable
    from datetime import datetime

    from val_scout.dao.reads.evaluation import Unit
    from val_scout.dao.store import Store
    from val_scout.schemas.checks.evaluation import RepeatNote


class Game(NamedTuple):
    game: int
    series: int
    event: str
    at: datetime
    team: str
    map: str
    agents: dict[str, tuple[int, int]]
    players: dict[int, tuple[str, int, int]]


def _top[K: (str, int)](scores: dict[K, float]) -> K | None:
    best = max(scores.values(), default=0)
    return min((a for a, s in scores.items() if s == best), default=None) if best > 0 else None


class History:
    def __init__(self) -> None:
        self.league: dict[str, list[int]] = defaultdict(lambda: [0, 0])
        self.own: dict[tuple[int, str], list[int]] = defaultdict(lambda: [0, 0])
        self.roster: dict[str, dict[int, tuple[str, int, int]]] = {}
        self.agent_on: dict[tuple[str, int, str], str] = {}
        self.most: dict[tuple[str, int], int] = defaultdict(int)
        self.on_map: dict[tuple[str, int, str], int] = defaultdict(int)
        self.last: dict[tuple[str, int], deque[tuple[int, int]]] = defaultdict(
            lambda: deque(maxlen=LAST_MAPS)
        )

    def add(self, g: Game) -> None:
        self.roster[g.team] = g.players
        for agent, (rounds, held) in g.agents.items():
            self.league[agent][0] += held
            self.league[agent][1] += rounds
        for player, (agent, rounds, held) in g.players.items():
            self.agent_on[g.team, player, g.map] = agent
            self.own[player, agent][0] += held
            self.own[player, agent][1] += rounds
            self.most[g.team, player] += held
            self.on_map[g.team, player, g.map] += held
            self.last[g.team, player].append((held, rounds))

    def rate(self, agent: str) -> float | None:
        held, rounds = self.league.get(agent, (0, 0))
        return held / rounds if rounds else None

    def named(self, g: Game, *, at_select: bool) -> int | None:
        last = self.roster[g.team]
        five = g.players if at_select else last
        scores = {}
        for player, (agent, _, _) in five.items():
            used = agent if at_select else self.agent_on.get((g.team, player, g.map), agent)
            rate = self.rate(used)
            if rate is None:
                continue
            if not at_select:
                held, rounds = self.own.get((player, used), (0, 0))
                rate = (held + PRIOR * rate) / (rounds + PRIOR)
            scores[player] = rate
        return _top(scores)

    def usual(self, g: Game, weapon: Weapon, *, at_select: bool) -> int | None:
        five = g.players if at_select else self.roster[g.team]
        if weapon == Weapon.outlaw:
            recent = {
                p: sum(h for h, _ in self.last[g.team, p])
                / (sum(n for _, n in self.last[g.team, p]) + SHARE_ROUNDS)
                for p in five
                if self.last.get((g.team, p))
            }
            found = _top(recent)
        else:
            found = _top({p: self.on_map.get((g.team, p, g.map), 0) for p in five})
        return (
            found if found is not None else _top({p: self.most.get((g.team, p), 0) for p in five})
        )


def holdout(
    games: Iterable[Game], weapon: Weapon = Weapon.operator, *, at_select: bool = False
) -> RepeatNote:
    played = sorted(games, key=lambda m: (m.at, m.game, m.team))
    history = History()
    by_series: dict[int, tuple[int, int]] = defaultdict(lambda: (0, 0))
    teams: set[str] = set()
    hit = [0, 0, 0]
    for earlier, series in by_event(played, attrgetter("series")):
        for g in earlier:
            history.add(g)
        for g in series:
            target = _top({p: held for p, (_, _, held) in g.players.items()})
            if target is None or g.team not in history.roster:
                continue
            named = history.named(g, at_select=at_select)
            usual = history.usual(g, weapon, at_select=at_select)
            gain, n = by_series[g.series]
            by_series[g.series] = (gain + (named == target) - (usual == target), n + 1)
            teams.add(g.team)
            hit[0] += named == target
            hit[1] += 1
            hit[2] += usual == target
    return repeat_note(
        HabitTest.share_gain,
        resampled(by_series, ratio).with_counts((hit[0], hit[1], hit[2], hit[1])),
        teams=len(teams),
        maps=hit[1],
    )


def run(store: Store, weapon: Weapon, *, at_select: bool = False) -> RepeatNote:
    players: dict[Unit, dict[int, tuple[str, int, int]]] = defaultdict(dict)
    agents: dict[Unit, dict[str, tuple[int, int]]] = defaultdict(dict)
    for w in worn(store, weapon):
        players[w.unit][w.player] = (w.agent, w.rounds, w.held)
        rounds, held = agents[w.unit].get(w.agent, (0, 0))
        agents[w.unit][w.agent] = (rounds + w.rounds, held + w.held)
    games = (
        Game(u.game, u.series, u.event, u.at, u.team, u.map, found, players[u])
        for u, found in agents.items()
    )
    return holdout(games, weapon, at_select=at_select)
