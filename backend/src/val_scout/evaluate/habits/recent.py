from collections import defaultdict
from itertools import groupby
from operator import attrgetter
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.rules import LIGHT_RECENT_SERIES, LIGHT_RECENT_WEIGHT, shrink_of
from val_scout.dao.reads.evaluation import units
from val_scout.evaluate.base.bootstrap import brier, resampled, skill
from val_scout.evaluate.base.notes import repeat_note
from val_scout.evaluate.habits.across_events import LIGHT_LEAST
from val_scout.evaluate.habits.habit_rounds import by_unit
from val_scout.schemas.enums import HabitKey, HabitTest

if TYPE_CHECKING:
    from collections.abc import Iterable
    from datetime import datetime

    from val_scout.dao.store import Store
    from val_scout.schemas.checks.evaluation import RepeatNote


class Played(NamedTuple):
    team: str
    series: int
    at: datetime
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
    scores: dict[int, tuple[float, float]] = defaultdict(lambda: (0.0, 0.0))
    teams: set[str] = set()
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
            teams.add(r.team)
            hit[0] += r.x
            hit[1] += r.n
        for r in started:
            league[0] += r.x
            league[1] += r.n
            total[r.team][0] += r.x
            total[r.team][1] += r.n
            last[r.team].append((r.x, r.n))
    return repeat_note(
        HabitTest.brier_skill,
        resampled(scores, skill).with_counts((hit[0], hit[1], 0, 0)),
        teams=len(teams),
        maps=len(scores),
    )


def run(store: Store) -> RepeatNote:
    starts: dict[int, datetime] = {}
    by_series: dict[tuple[str, int], tuple[int, int]] = defaultdict(lambda: (0, 0))
    counts = by_unit(store, HabitKey.light_buy)
    for u in units(store):
        starts.setdefault(u.series, u.at)
        if u in counts:
            (x, n), (more_x, more_n) = by_series[u.team, u.series], counts[u]
            by_series[u.team, u.series] = (x + more_x, n + more_n)
    played = [Played(t, s, starts[s], x, n) for (t, s), (x, n) in by_series.items()]
    return holdout(played, shrink_of(HabitKey.light_buy), LIGHT_LEAST)
