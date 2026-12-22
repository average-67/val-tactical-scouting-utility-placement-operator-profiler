from typing import TYPE_CHECKING

from val_scout.core.rules import ANGLE_TEST
from val_scout.evaluate.next_event import gain_note
from val_scout.services import angles

if TYPE_CHECKING:
    from sqlalchemy import Connection, Subquery

    from val_scout.schemas.evaluation import FeatureNote

LABEL = (
    "a team's most frequent Operator kill angle on a map and side (killer cell to victim cell, "
    "3+ kills from 2+ series) is used again in its next event: that event's kills from the "
    "angle's killer cell that end in its victim cell, against the victim cell the league's "
    "earlier kills from that cell most often end in (10+ kills, 3+ teams); the interval resamples "
    "series (kills, series)"
)


def holdout(conn: Connection, u: Subquery) -> list[FeatureNote]:
    return gain_note(angles.trials(conn, u), ANGLE_TEST, LABEL)
