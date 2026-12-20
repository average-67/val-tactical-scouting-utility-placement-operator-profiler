# Who holds a weapon, named from the agents a team played last. Every event is forecast from the
# games before its first game. Rule: of the players in the team's latest earlier map, the one
# whose agent the league held the weapon on in the largest share of its earlier rounds. Baseline:
# of the same players, the one who held it in most earlier rounds. A map counts when the team held
# the weapon in it; it is a hit when the player named is the one who held it in most rounds.

from collections import defaultdict
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.evidence import Rate
from val_scout.evaluate.bootstrap import resampled
from val_scout.schemas.enums import HabitTest, Unit
from val_scout.schemas.evaluation import RepeatNote

if TYPE_CHECKING:
    from collections.abc import Iterable
    from datetime import datetime


class Game(NamedTuple):
    game: str
    series: str
    event: str
    at: datetime
    team: str
    agents: dict[str, tuple[int, int]]  # agent -> player-rounds, rounds the weapon was held
    players: dict[str, tuple[str, int]]  # player -> his agent, rounds he held the weapon


def _top(scores: dict[str, float]) -> str | None:
    best = max(scores.values(), default=0)
    return min((a for a, s in scores.items() if s == best), default=None) if best > 0 else None


def holdout(games: Iterable[Game]) -> RepeatNote:
    played = sorted(games, key=lambda m: (m.at, m.game, m.team))
    first: dict[str, datetime] = {}
    for g in played:
        first[g.event] = min(first.get(g.event, g.at), g.at)
    by_event: dict[str, list[Game]] = defaultdict(list)
    for g in played:
        by_event[g.event].append(g)
    league: dict[str, list[int]] = defaultdict(lambda: [0, 0])
    mine: dict[tuple[str, str], int] = defaultdict(int)  # team and player -> rounds held
    roster: dict[str, dict[str, tuple[str, int]]] = {}
    by_series: dict[str, tuple[int, int, int]] = defaultdict(lambda: (0, 0, 0))
    teams: set[str] = set()
    hit = [0, 0]
    seen = 0
    for event, cut in sorted(first.items(), key=lambda e: (e[1], e[0])):
        while seen < len(played) and played[seen].at < cut:
            g = played[seen]
            roster[g.team] = g.players
            for agent, (rounds, held) in g.agents.items():
                league[agent][0] += held
                league[agent][1] += rounds
            for player, (_, held) in g.players.items():
                mine[g.team, player] += held
            seen += 1
        for g in by_event[event]:
            target = _top({p: held for p, (_, held) in g.players.items()})
            last = roster.get(g.team)
            if target is None or not last:
                continue
            rates = {
                p: league[agent][0] / league[agent][1]
                for p, (agent, _) in last.items()
                if league[agent][1]
            }
            named = _top(rates)
            usual = _top({p: mine[g.team, p] for p in last})
            ok, base, n = by_series[g.series]
            by_series[g.series] = (ok + (named == target), base + (usual == target), n + 1)
            teams.add(g.team)
            hit[0] += named == target
            hit[1] += 1

    def gain(pairs: list[tuple[int, int, int]]) -> float | None:
        total = sum(k for _, _, k in pairs)
        return (sum(a - b for a, b, _ in pairs)) / total if total else None

    found = resampled(by_series, gain)
    return RepeatNote(
        hit=Rate(x=hit[0], n=hit[1], unit=Unit.maps) if hit[1] else None,
        statistic=HabitTest.share_gain,
        maps=hit[1],
        teams=len(teams),
        value=found.value,
        low=found.low,
        high=found.high,
        baseline=None,
        p=found.p,
    )
