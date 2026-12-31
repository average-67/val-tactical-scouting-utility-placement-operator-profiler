from collections import defaultdict
from typing import TYPE_CHECKING, NamedTuple

from val_scout.dao.reads.evaluation import worn
from val_scout.evaluate.base.bootstrap import ratio, resampled
from val_scout.evaluate.base.notes import repeat_note
from val_scout.evaluate.base.walk import by_event
from val_scout.schemas.enums import HabitTest, Weapon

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
    agents: dict[str, tuple[int, int]]
    players: dict[int, tuple[str, int]]


def _top[K: (str, int)](scores: dict[K, float]) -> K | None:
    best = max(scores.values(), default=0)
    return min((a for a, s in scores.items() if s == best), default=None) if best > 0 else None


def holdout(games: Iterable[Game], *, at_select: bool = False) -> RepeatNote:
    played = sorted(games, key=lambda m: (m.at, m.game, m.team))
    league: dict[str, list[int]] = defaultdict(lambda: [0, 0])
    mine: dict[tuple[str, int], int] = defaultdict(int)
    roster: dict[str, dict[int, tuple[str, int]]] = {}
    by_series: dict[int, tuple[int, int]] = defaultdict(lambda: (0, 0))
    teams: set[str] = set()
    hit = [0, 0, 0]
    for earlier, event in by_event(played):
        for g in earlier:
            roster[g.team] = g.players
            for agent, (rounds, held) in g.agents.items():
                league[agent][0] += held
                league[agent][1] += rounds
            for player, (_, held) in g.players.items():
                mine[g.team, player] += held
        for g in event:
            target = _top({p: held for p, (_, held) in g.players.items()})
            last = roster.get(g.team)
            if target is None or not last:
                continue
            five = g.players if at_select else last
            rates = {
                p: league[agent][0] / league[agent][1]
                for p, (agent, _) in five.items()
                if league[agent][1]
            }
            named = _top(rates)
            usual = _top({p: mine[g.team, p] for p in five})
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
    players: dict[Unit, dict[int, tuple[str, int]]] = defaultdict(dict)
    agents: dict[Unit, dict[str, tuple[int, int]]] = defaultdict(dict)
    for w in worn(store, weapon):
        players[w.unit][w.player] = (w.agent, w.held)
        rounds, held = agents[w.unit].get(w.agent, (0, 0))
        agents[w.unit][w.agent] = (rounds + w.rounds, held + w.held)
    games = (
        Game(u.game, u.series, u.event, u.at, u.team, found, players[u])
        for u, found in agents.items()
    )
    return holdout(games, at_select=at_select)
