# The last series of a team blended into its habit rate, held out series by series: every series is
# forecast from the series that started before it. The served rate is the team's whole earlier
# record shrunk towards the league's (`services/habits.py`); the blend adds the team's last
# `LIGHT_RECENT_SERIES` series with `LIGHT_RECENT_WEIGHT` pseudo-rounds of that rate. The Brier
# skill of the blend over the served rate adds up over rounds and the bootstrap resamples whole
# series.

from collections import defaultdict
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.evidence import Rate
from val_scout.core.rules import LIGHT_RECENT_SERIES, LIGHT_RECENT_WEIGHT
from val_scout.evaluate.bootstrap import resampled
from val_scout.schemas.enums import HabitTest, Unit
from val_scout.schemas.evaluation import RepeatNote

if TYPE_CHECKING:
    from collections.abc import Iterable
    from datetime import datetime


class Played(NamedTuple):
    team: str
    series: str
    at: datetime
    x: int
    n: int


def _brier(p: float, x: int, n: int) -> float:
    return x * (1 - p) ** 2 + (n - x) * p * p


def blend(
    recent: Iterable[tuple[int, int]], served: float, weight: int = LIGHT_RECENT_WEIGHT
) -> float:
    x = n = 0
    for rx, rn in recent:
        x += rx
        n += rn
    return (x + weight * served) / (n + weight)


def holdout(rows: Iterable[Played], prior: int, least: int) -> RepeatNote:
    played = sorted(rows, key=lambda p: (p.at, p.series, p.team))
    by_series: dict[str, list[Played]] = defaultdict(list)
    for r in played:
        by_series[r.series].append(r)
    order = list(dict.fromkeys(r.series for r in played))
    league = [0, 0]
    total: dict[str, list[int]] = defaultdict(lambda: [0, 0])
    last: dict[str, list[tuple[int, int]]] = defaultdict(list)
    scores: dict[str, tuple[float, float]] = defaultdict(lambda: (0.0, 0.0))
    units: set[str] = set()
    hit = [0, 0]
    for sid in order:
        for r in by_series[sid]:
            if not r.n or not league[1] or total[r.team][1] < least:
                continue
            served = (total[r.team][0] + prior * league[0] / league[1]) / (total[r.team][1] + prior)
            own, ref = scores[sid]
            scores[sid] = (
                own + _brier(blend(last[r.team][-LIGHT_RECENT_SERIES:], served), r.x, r.n),
                ref + _brier(served, r.x, r.n),
            )
            units.add(r.team)
            hit[0] += r.x
            hit[1] += r.n
        for r in by_series[sid]:
            league[0] += r.x
            league[1] += r.n
            total[r.team][0] += r.x
            total[r.team][1] += r.n
            last[r.team].append((r.x, r.n))

    def skill(pairs: list[tuple[float, float]]) -> float | None:
        denom = sum(w for _, w in pairs)
        return 1 - sum(o for o, _ in pairs) / denom if denom else None

    found = resampled(scores, skill)
    return RepeatNote(
        hit=Rate(x=hit[0], n=hit[1], unit=Unit.rounds) if hit[1] else None,
        statistic=HabitTest.brier_skill,
        maps=len(scores),
        teams=len(units),
        value=found.value,
        low=found.low,
        high=found.high,
        baseline=None,
        p=found.p,
    )
