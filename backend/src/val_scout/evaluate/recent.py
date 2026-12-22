from collections import defaultdict
from itertools import groupby
from operator import attrgetter
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.rules import LIGHT_RECENT_SERIES, LIGHT_RECENT_WEIGHT, shrink_of
from val_scout.evaluate.across_events import LIGHT_LEAST
from val_scout.evaluate.bootstrap import brier, resampled, skill
from val_scout.evaluate.notes import repeat_note
from val_scout.evaluate.walk import game_counts, games_info
from val_scout.schemas.enums import HabitKey, HabitTest

if TYPE_CHECKING:
    from collections.abc import Iterable, Mapping
    from datetime import datetime

    from sqlalchemy import Connection, Subquery

    from val_scout.schemas.evaluation import RepeatNote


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
    return repeat_note(
        HabitTest.brier_skill,
        resampled(scores, skill).with_counts((hit[0], hit[1], 0, 0)),
        teams=len(units),
        maps=len(scores),
    )


def run(conn: Connection, u: Subquery, per_game: Mapping) -> RepeatNote:
    counts = game_counts(per_game[HabitKey.light_buy])
    starts: dict[str, datetime] = {}
    by_series: dict[tuple[str, str], tuple[int, int]] = defaultdict(lambda: (0, 0))
    for (game, team), (series, _, at) in games_info(conn, u).items():
        starts.setdefault(series, at)  # games come in start order
        if (game, team) in counts:
            x, n = by_series[team, series]
            more_x, more_n = counts[game, team]
            by_series[team, series] = (x + more_x, n + more_n)
    played = [Played(t, s, starts[s], x, n) for (t, s), (x, n) in by_series.items()]
    return holdout(played, shrink_of(HabitKey.light_buy), LIGHT_LEAST)
