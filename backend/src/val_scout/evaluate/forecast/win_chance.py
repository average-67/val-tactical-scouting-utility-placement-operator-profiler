from collections import defaultdict
from typing import TYPE_CHECKING

from val_scout.core.numbers.evidence import Evidence, Share
from val_scout.core.numbers.rating import BAND_KEYS, Called, band_of, walk
from val_scout.core.rules import WIN_CHANCE_TEST, WIN_UNDER_READY_TEST
from val_scout.evaluate.base.bootstrap import share_gain
from val_scout.evaluate.base.notes import repeat_note
from val_scout.evaluate.base.study import Study
from val_scout.schemas.checks.evaluation import FeatureNote
from val_scout.schemas.enums import HabitTest
from val_scout.schemas.matchup.rating import WinBand
from val_scout.services.matchup.rating import map_results

if TYPE_CHECKING:
    from collections.abc import Iterable

    from val_scout.core.numbers.rating import Result
    from val_scout.dao.store import Store

LABEL = (
    "map win chance from both teams' earlier maps, its favourite against the team with the "
    "better record"
)
UNDER_LABEL = "the same while a team has under 10 earlier maps"
EVEN = 0.5


def _note(key: str, label: str, scored: list[Called]) -> FeatureNote:
    by_series: dict[int, list[int]] = defaultdict(lambda: [0, 0, 0, 0])
    for c in scored:
        row = by_series[c.series]
        row[0] += (c.p_first > EVEN) == c.first_won
        row[1] += 1
        row[2] += c.record_first == c.first_won
        row[3] += 1
    found = share_gain(by_series)
    favourite, plain = (sum(row[i] for row in by_series.values()) for i in (0, 2))
    note = repeat_note(
        HabitTest.share_gain,
        found.with_counts((favourite, len(scored), plain, len(scored))),
        teams=0,
        maps=len(scored),
    )
    return FeatureNote(
        **note.model_dump(),
        key=key,
        label=label,
        evidence=Evidence.estimated if found.low and found.low > 0 else Evidence.history,
    )


def score(results: Iterable[Result]) -> tuple[FeatureNote, FeatureNote, list[WinBand]]:
    called = list(walk(results))
    scored = [c for c in called if c.ready]
    under = [c for c in called if not c.ready and c.games >= 1]
    bands: dict[str, list[int]] = {key: [0, 0] for key in BAND_KEYS}
    for c in scored:
        for p, won in ((c.p_first, c.first_won), (1 - c.p_first, not c.first_won)):
            cell = bands[band_of(p)]
            cell[0] += won
            cell[1] += 1
    return (
        _note(WIN_CHANCE_TEST, LABEL, scored),
        _note(WIN_UNDER_READY_TEST, UNDER_LABEL, under),
        [
            WinBand(band=f"band_{key}", rate=Share(count=x, total=n))
            for key, (x, n) in bands.items()
            if n
        ],
    )


class WinChance(Study[tuple[FeatureNote, FeatureNote, list[WinBand]]]):
    name = "win_chance"
    hackathon_only = True

    def run(self, store: Store) -> tuple[FeatureNote, FeatureNote, list[WinBand]]:
        return score(map_results(store))
