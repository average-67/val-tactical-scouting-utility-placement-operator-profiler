from collections import defaultdict
from typing import TYPE_CHECKING

from val_scout.core.evidence import Evidence, Rate
from val_scout.core.rating import BAND_KEYS, band_of, walk
from val_scout.core.rules import WIN_CHANCE_TEST
from val_scout.evaluate.bootstrap import resampled
from val_scout.schemas.enums import HabitTest, Unit
from val_scout.schemas.rating import WinBand
from val_scout.schemas.reference import FeatureNote
from val_scout.services.rating import map_results

if TYPE_CHECKING:
    from sqlalchemy import Connection

LABEL = "map win chance from both teams' earlier maps, latest season, against a coin"
EVEN = 0.5


def score(results: list[dict]) -> tuple[FeatureNote, list[WinBand]]:
    called = [c for c in walk(results) if c.ready]
    latest = max((c.season for c in called), default=None)
    scored = [c for c in called if c.season == latest]
    by_series: dict[str, tuple[float, float]] = defaultdict(lambda: (0.0, 0.0))
    bands: dict[str, list[int]] = {key: [0, 0] for key in BAND_KEYS}
    for c in scored:
        miss = (c.p_first - c.first_won) ** 2
        own, coin = by_series[c.series]
        by_series[c.series] = (own + miss, coin + (EVEN - c.first_won) ** 2)
        for p, won in ((c.p_first, c.first_won), (1 - c.p_first, not c.first_won)):
            cell = bands[band_of(p)]
            cell[0] += won
            cell[1] += 1

    def skill(pairs: list[tuple[float, float]]) -> float:
        return 1 - sum(o for o, _ in pairs) / sum(c for _, c in pairs)

    found = resampled(by_series, skill) if scored else None
    favourite = sum((c.p_first > EVEN) == c.first_won for c in scored)
    note = FeatureNote(
        key=WIN_CHANCE_TEST,
        evidence=Evidence.estimated if found and found.low and found.low > 0 else Evidence.history,
        p=found.p if found else None,
        label=LABEL,
        statistic=HabitTest.brier_skill,
        maps=len(scored),
        teams=0,
        value=found.value if found else None,
        low=found.low if found else None,
        high=found.high if found else None,
        baseline=None,
        hit=Rate(x=favourite, n=len(scored), unit=Unit.maps) if scored else None,
    )
    return note, [
        WinBand(band=f"band_{key}", rate=Rate(x=x, n=n, unit=Unit.maps))
        for key, (x, n) in bands.items()
        if n
    ]


def run(conn: Connection) -> tuple[FeatureNote, list[WinBand]]:
    return score(map_results(conn))
