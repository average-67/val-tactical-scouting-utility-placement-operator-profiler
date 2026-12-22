from collections import defaultdict
from itertools import groupby
from operator import attrgetter
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.evidence import Share
from val_scout.core.rules import LIGHT_RECENT_SERIES, LIGHT_RECENT_WEIGHT
from val_scout.evaluate.bootstrap import brier, resampled
from val_scout.schemas.enums import HabitTest
from val_scout.schemas.evaluation import RepeatNote

if TYPE_CHECKING:
    from collections.abc import Iterable
    from datetime import datetime


class Played(NamedTuple):
    team: str
    series: str
    at: datetime  # the series start, the same for both teams
    x: int
    n: int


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
    league = [0, 0]
    total: dict[str, list[int]] = defaultdict(lambda: [0, 0])
    last: dict[str, list[tuple[int, int]]] = defaultdict(list)
    scores: dict[str, tuple[float, float]] = defaultdict(lambda: (0.0, 0.0))
    units: set[str] = set()
    hit = [0, 0]
    for _, together in groupby(played, key=attrgetter("at")):
        started = list(together)
        for r in started:
            if not r.n or not league[1] or total[r.team][1] < least:
                continue
            served = (total[r.team][0] + prior * league[0] / league[1]) / (total[r.team][1] + prior)
            own, ref = scores[r.series]
            scores[r.series] = (
                own + brier(blend(last[r.team][-LIGHT_RECENT_SERIES:], served), r.x, r.n),
                ref + brier(served, r.x, r.n),
            )
            units.add(r.team)
            hit[0] += r.x
            hit[1] += r.n
        for r in started:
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
        hit=Share(count=hit[0], total=hit[1]) if hit[1] else None,
        statistic=HabitTest.brier_skill,
        maps=len(scores),
        teams=len(units),
        value=found.value,
        low=found.low,
        high=found.high,
        baseline=None,
        p=found.p,
    )
