from collections import defaultdict
from typing import TYPE_CHECKING

from val_scout.core.rules import AIM_TEST
from val_scout.evaluate.bootstrap import ratio, resampled
from val_scout.evaluate.family import settle
from val_scout.evaluate.notes import feature_note, repeat_note
from val_scout.schemas.enums import HabitTest
from val_scout.services import aim

if TYPE_CHECKING:
    from sqlalchemy import Connection, Subquery

    from val_scout.schemas.evaluation import FeatureNote

LABEL = (
    "a thrower's flash, smoke, recon or stall casts in the next event are aimed within 25 degrees "
    "of the direction of his earlier casts from the same 5 m cell (4+ casts from 3+ series, mean "
    "direction length 0.9+), against other teams' earlier casts from that cell aimed the same way "
    "(casts, teams)"
)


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
    note = repeat_note(
        HabitTest.share_gain,
        resampled(by_team, ratio).with_counts((hits, total, round(expected), total)),
        teams=len(by_team),
    )
    return settle([feature_note(note, AIM_TEST, LABEL)])
