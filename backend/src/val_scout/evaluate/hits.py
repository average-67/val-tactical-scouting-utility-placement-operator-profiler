from typing import TYPE_CHECKING

from val_scout.core.rules import HITS_TEST
from val_scout.evaluate.next_event import gain_note
from val_scout.services import hits as served

if TYPE_CHECKING:
    from sqlalchemy import Connection, Subquery

    from val_scout.schemas.evaluation import FeatureNote

LABEL = (
    "a team's top 3 cells where an ability hit enemies on a map and side (3+ rounds with a hit "
    "from 2+ series each) are hit again in its next event: the event's rounds with the ability "
    "cast that have a hit in those cells, against the league's top 3 cells for that ability, map "
    "and side from other teams' earlier rounds (10+ rounds with a hit, 3+ teams); the interval "
    "resamples series (rounds with a cast, series)"
)


def holdout(conn: Connection, u: Subquery) -> list[FeatureNote]:
    return gain_note(served.trials(conn, u), HITS_TEST, LABEL)
