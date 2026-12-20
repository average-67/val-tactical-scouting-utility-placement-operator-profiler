# Habit rates held out by event: every event is forecast from the games that started before its
# first game. A unit (a team, or a player with an ability) with `least` earlier chances forecasts
# its chances in the event with its rate shrunk towards the league's earlier rate for the same
# cell (the served rule, `services/habits.py`), against the league's rate alone; the Brier skill
# adds up over chances and the bootstrap resamples whole series.

from collections import defaultdict
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.evidence import Rate
from val_scout.evaluate.bootstrap import resampled
from val_scout.schemas.enums import HabitTest, Unit
from val_scout.schemas.evaluation import RepeatNote

if TYPE_CHECKING:
    from collections.abc import Iterable
    from datetime import datetime


class Row(NamedTuple):
    game: str
    series: str
    event: str
    at: datetime
    unit: str  # who forecasts: a team, or a player and an ability
    cell: str  # the league rate it is shrunk towards: "" for one, or an ability
    x: int
    n: int


def _brier(p: float, x: int, n: int) -> float:
    return x * (1 - p) ** 2 + (n - x) * p * p


def holdout(rows: Iterable[Row], prior: int, least: int, count: Unit) -> RepeatNote:
    played = sorted(rows, key=lambda row: (row.at, row.game, row.unit, row.cell))
    first: dict[str, datetime] = {}
    for r in played:
        first[r.event] = min(first.get(r.event, r.at), r.at)
    by_event: dict[str, list[Row]] = defaultdict(list)
    for r in played:
        by_event[r.event].append(r)
    league: dict[str, list[int]] = defaultdict(lambda: [0, 0])
    mine: dict[str, list[int]] = defaultdict(lambda: [0, 0])
    scores: dict[str, tuple[float, float]] = defaultdict(lambda: (0.0, 0.0))
    units: set[str] = set()
    games: set[str] = set()
    hit = [0, 0]
    seen = 0  # rows before the event's first game, added once
    for event, cut in sorted(first.items(), key=lambda e: (e[1], e[0])):
        while seen < len(played) and played[seen].at < cut:
            r = played[seen]
            for total, key in ((league, r.cell), (mine, r.unit)):
                total[key][0] += r.x
                total[key][1] += r.n
            seen += 1
        for r in by_event[event]:
            x_cell, n_cell = league[r.cell]
            n_unit = mine[r.unit][1]
            if not r.n or not n_cell or n_unit < least:
                continue
            base = x_cell / n_cell
            p = (mine[r.unit][0] + prior * base) / (n_unit + prior)
            own, ref = scores[r.series]
            scores[r.series] = (own + _brier(p, r.x, r.n), ref + _brier(base, r.x, r.n))
            units.add(r.unit)
            games.add(r.game)
            hit[0] += r.x
            hit[1] += r.n

    def skill(pairs: list[tuple[float, float]]) -> float | None:
        denom = sum(w for _, w in pairs)
        return 1 - sum(o for o, _ in pairs) / denom if denom else None

    found = resampled(scores, skill)
    return RepeatNote(
        hit=Rate(x=hit[0], n=hit[1], unit=count) if hit[1] else None,
        statistic=HabitTest.brier_skill,
        maps=len(games),
        teams=len(units),
        value=found.value,
        low=found.low,
        high=found.high,
        baseline=None,
        p=found.p,
    )
