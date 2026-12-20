from collections import defaultdict
from typing import TYPE_CHECKING

from val_scout.core.evidence import Evidence, Rate
from val_scout.core.rules import AIM_TEST
from val_scout.evaluate.bootstrap import resampled
from val_scout.evaluate.family import settle
from val_scout.schemas.enums import HabitTest, Unit
from val_scout.schemas.evaluation import FeatureNote
from val_scout.services import aim

if TYPE_CHECKING:
    from sqlalchemy import Connection, Subquery

LABEL = (
    "a thrower's flash, smoke, recon or stall casts in the next event are aimed within 25 degrees "
    "of the direction of his earlier casts from the same 5 m cell (4+ casts from 3+ series, mean "
    "direction length 0.9+), against other teams' earlier casts from that cell aimed the same way "
    "(casts, teams)"
)


def _mean(pairs: list[tuple[float, int]]) -> float:
    return sum(g for g, _ in pairs) / sum(c for _, c in pairs)


def holdout(conn: Connection, u: Subquery) -> list[FeatureNote]:
    by_team: dict[str, tuple[float, int]] = defaultdict(lambda: (0.0, 0))
    hits = total = 0
    expected = 0.0
    for t in aim.trials(conn, u):
        gain, count = by_team[t.team]
        by_team[t.team] = (gain + t.hit - t.n * t.league, count + t.n)
        hits += t.hit
        total += t.n
        expected += t.n * t.league
    found = resampled(by_team, _mean) if by_team else None
    return settle(
        [
            FeatureNote(
                key=AIM_TEST,
                label=LABEL,
                statistic=HabitTest.share_gain,
                maps=0,
                teams=len(found.teams) if found else 0,
                value=found.value if found else None,
                low=found.low if found else None,
                high=found.high if found else None,
                baseline=None,
                p=found.p if found else None,
                evidence=Evidence.untested,
                hit=Rate(x=hits, n=total, unit=Unit.casts) if total else None,
                league=Rate(x=round(expected), n=total, unit=Unit.casts) if total else None,
            )
        ]
    )
