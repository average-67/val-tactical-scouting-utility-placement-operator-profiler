from collections import defaultdict
from typing import TYPE_CHECKING

from val_scout.core.evidence import Evidence, Share
from val_scout.core.rules import ANGLE_TEST
from val_scout.evaluate.bootstrap import resampled
from val_scout.evaluate.family import settle
from val_scout.schemas.enums import HabitTest
from val_scout.schemas.evaluation import FeatureNote
from val_scout.services import angles

if TYPE_CHECKING:
    from sqlalchemy import Connection, Subquery

LABEL = (
    "a team's most frequent Operator kill angle on a map and side (killer cell to victim cell, "
    "3+ kills from 2+ series) is used again in its next event: that event's kills from the "
    "angle's killer cell that end in its victim cell, against the victim cell the league's "
    "earlier kills from that cell most often end in (10+ kills, 3+ teams); the interval resamples "
    "series (kills, series)"
)


def _gain(pairs: list[tuple[int, int]]) -> float:
    return sum(g for g, _ in pairs) / sum(n for _, n in pairs)


def holdout(conn: Connection, u: Subquery) -> list[FeatureNote]:
    by_series: dict[str, tuple[int, int]] = defaultdict(lambda: (0, 0))
    teams: set[str] = set()
    hits = rival = total = 0
    for t in angles.trials(conn, u):
        gain, n = by_series[t.series]
        by_series[t.series] = (gain + t.hit - t.league_hit, n + t.n)
        teams.add(t.team)
        hits += t.hit
        rival += t.league_hit
        total += t.n
    found = resampled(by_series, _gain) if by_series else None
    return settle(
        [
            FeatureNote(
                key=ANGLE_TEST,
                label=LABEL,
                statistic=HabitTest.share_gain,
                maps=0,
                teams=len(teams),
                value=found.value if found else None,
                low=found.low if found else None,
                high=found.high if found else None,
                baseline=None,
                p=found.p if found else None,
                evidence=Evidence.untested,
                hit=Share(count=hits, total=total) if total else None,
                league=Share(count=rival, total=total) if total else None,
            )
        ]
    )
