# The light buy after a lost pistol, held out by event: every event is forecast from the games that
# started before its first game. A team with LEAST_ROUNDS earlier rounds forecasts its rounds in
# the event with its shrunk rate (the served rule, `services/habits.py`) against the league's
# earlier rate alone; the Brier skill adds up over rounds and the bootstrap resamples whole series.

from collections import defaultdict
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.evidence import Rate
from val_scout.core.rules import SHRINK
from val_scout.evaluate.bootstrap import resampled
from val_scout.schemas.enums import HabitKey, HabitTest, Unit
from val_scout.schemas.reference import RepeatNote

if TYPE_CHECKING:
    from collections.abc import Iterable, Mapping
    from datetime import datetime

LEAST_ROUNDS = 4  # earlier rounds a team needs before its own rate forecasts
PRIOR = SHRINK[HabitKey.light_buy, None]


class Game(NamedTuple):
    game: str
    team: str
    series: str
    event: str
    at: datetime


def _brier(p: float, x: int, n: int) -> float:
    return x * (1 - p) ** 2 + (n - x) * p * p


# games: every kept team-game; counts: (team, game) -> x, n of the habit in it
def holdout(
    games: Iterable[Game], counts: Mapping[tuple[str, str], tuple[int, int]], prior: int = PRIOR
) -> RepeatNote:
    played = sorted(games, key=lambda g: (g.at, g.game, g.team))
    first: dict[str, datetime] = {}
    for g in played:
        first[g.event] = min(first.get(g.event, g.at), g.at)
    scores: dict[str, tuple[float, float]] = defaultdict(lambda: (0.0, 0.0))
    teams: set[str] = set()
    maps: set[str] = set()
    hit = [0, 0]
    for event, cut in sorted(first.items(), key=lambda e: (e[1], e[0])):
        league, mine = [0, 0], defaultdict(lambda: [0, 0])
        for g in played:
            if g.at >= cut:
                break
            x, n = counts.get((g.team, g.game), (0, 0))
            league[0] += x
            league[1] += n
            mine[g.team][0] += x
            mine[g.team][1] += n
        if not league[1]:
            continue
        base = league[0] / league[1]
        for g in played:
            x, n = counts.get((g.team, g.game), (0, 0))
            if g.event != event or not n or mine[g.team][1] < LEAST_ROUNDS:
                continue
            p = (mine[g.team][0] + prior * base) / (mine[g.team][1] + prior)
            own, ref = scores[g.series]
            scores[g.series] = (own + _brier(p, x, n), ref + _brier(base, x, n))
            teams.add(g.team)
            maps.add(g.game)
            hit[0] += x
            hit[1] += n

    def skill(pairs: list[tuple[float, float]]) -> float | None:
        ref = sum(r for _, r in pairs)
        return 1 - sum(o for o, _ in pairs) / ref if ref else None

    found = resampled(scores, skill)
    return RepeatNote(
        hit=Rate(x=hit[0], n=hit[1], unit=Unit.rounds) if hit[1] else None,
        statistic=HabitTest.brier_skill,
        maps=len(maps),
        teams=len(teams),
        value=found.value,
        low=found.low,
        high=found.high,
        baseline=None,
    )
