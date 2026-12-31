from typing import TYPE_CHECKING

from val_scout.core.rules import HITS_TEST
from val_scout.evaluate.base.next_event import gain_note
from val_scout.evaluate.base.study import Study
from val_scout.schemas.checks.evaluation import FeatureNote
from val_scout.services.fights import hits as served

if TYPE_CHECKING:
    from val_scout.dao.store import Store

LABEL = (
    "a team's top 3 cells where an ability hit enemies on a map and side (3+ rounds with a hit "
    "from 2+ series each) are hit again in its next event: the event's rounds with the ability "
    "cast that have a hit in those cells, against the league's top 3 cells for that ability, map "
    "and side from other teams' earlier rounds (10+ rounds with a hit, 3+ teams); the interval "
    "resamples series (rounds with a cast, series)"
)


class Hits(Study[list[FeatureNote]]):
    name = "hits"

    def run(self, store: Store) -> list[FeatureNote]:
        return gain_note(served.trials(store), HITS_TEST, LABEL)
