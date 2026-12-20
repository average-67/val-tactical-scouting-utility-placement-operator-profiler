from collections import defaultdict
from typing import TYPE_CHECKING

from val_scout.core.evidence import Evidence, Share
from val_scout.core.rules import HITS_TEST
from val_scout.evaluate.bootstrap import resampled
from val_scout.evaluate.family import settle
from val_scout.schemas.enums import HabitTest
from val_scout.schemas.evaluation import FeatureNote
from val_scout.services import hits as served

if TYPE_CHECKING:
    from sqlalchemy import Connection, Subquery

LABEL = (
    "a team's top 3 cells where an ability hit enemies on a map and side (3+ rounds with a hit "
    "from 2+ series each) are hit again in its next event: the event's rounds with the ability "
    "cast that have a hit in those cells, against the league's top 3 cells for that ability, map "
    "and side from other teams' earlier rounds (10+ rounds with a hit, 3+ teams); the interval "
    "resamples series (rounds with a cast, series)"
)


def _gain(pairs: list[tuple[int, int]]) -> float:
    return sum(g for g, _ in pairs) / sum(n for _, n in pairs)


def holdout(conn: Connection, u: Subquery) -> list[FeatureNote]:
    by_series: dict[str, tuple[int, int]] = defaultdict(lambda: (0, 0))
    teams: set[str] = set()
    hits = rival = total = 0
    for t in served.trials(conn, u):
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
                key=HITS_TEST,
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
