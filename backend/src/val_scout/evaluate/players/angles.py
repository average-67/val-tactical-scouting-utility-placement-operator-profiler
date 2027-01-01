from typing import TYPE_CHECKING

from val_scout.core.rules import ANGLE_TEST
from val_scout.evaluate.base.next_event import gain_note
from val_scout.evaluate.base.study import Study
from val_scout.schemas.checks.evaluation import FeatureNote
from val_scout.services.fights import angles

if TYPE_CHECKING:
    from val_scout.dao.store import Store

LABEL = (
    "a team's most frequent Operator kill angle on a map and side (killer cell to victim cell, "
    "3+ kills from 2+ series) is used again in its next event: that event's kills from the "
    "angle's killer cell that end in its victim cell, against the victim cell the league's "
    "earlier kills from that cell most often end in (10+ kills, 3+ teams); the interval resamples "
    "series (kills, series)"
)


class Angles(Study[list[FeatureNote]]):
    name = "angles"

    def run(self, store: Store) -> list[FeatureNote]:
        return gain_note(angles.trials(store), ANGLE_TEST, LABEL)
