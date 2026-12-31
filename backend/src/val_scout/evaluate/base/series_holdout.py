from collections import defaultdict
from operator import attrgetter
from typing import TYPE_CHECKING, NamedTuple

from val_scout.evaluate.base.bootstrap import brier, resampled, skill
from val_scout.evaluate.base.notes import repeat_note
from val_scout.evaluate.base.walk import by_event
from val_scout.schemas.enums import HabitTest

if TYPE_CHECKING:
    from collections.abc import Iterable
    from datetime import datetime

    from val_scout.dao.reads.evaluation import Hits, Unit
    from val_scout.schemas.checks.evaluation import RepeatNote


class Row(NamedTuple):
    game: int
    series: int
    event: str
    at: datetime
    unit: str
    cell: str
    x: int
    n: int


def row_of(u: Unit, unit: str, cell: str, hits: Hits) -> Row:
    return Row(u.game, u.series, u.event, u.at, unit, cell, *hits)


def holdout(rows: Iterable[Row], prior: int, least: int) -> RepeatNote:
    played = sorted(rows, key=lambda row: (row.at, row.game, row.unit, row.cell))
    league: dict[str, list[int]] = defaultdict(lambda: [0, 0])
    mine: dict[str, list[int]] = defaultdict(lambda: [0, 0])
    scores: dict[int, tuple[float, float]] = defaultdict(lambda: (0.0, 0.0))
    units: set[str] = set()
    games: set[int] = set()
    hit = [0, 0]
    for earlier, event in by_event(played, attrgetter("series")):
        for r in earlier:
            for total, key in ((league, r.cell), (mine, r.unit)):
                total[key][0] += r.x
                total[key][1] += r.n
        for r in event:
            x_cell, n_cell = league[r.cell]
            n_unit = mine[r.unit][1]
            if not r.n or not n_cell or n_unit < least:
                continue
            base = x_cell / n_cell
            p = (mine[r.unit][0] + prior * base) / (n_unit + prior)
            own, ref = scores[r.series]
            scores[r.series] = (own + brier(p, r.x, r.n), ref + brier(base, r.x, r.n))
            units.add(r.unit)
            games.add(r.game)
            hit[0] += r.x
            hit[1] += r.n
    return repeat_note(
        HabitTest.brier_skill,
        resampled(scores, skill).with_counts((hit[0], hit[1], 0, 0)),
        teams=len(units),
        maps=len(games),
    )
