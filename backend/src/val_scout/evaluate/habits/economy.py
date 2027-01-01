from typing import TYPE_CHECKING

from val_scout.dao.reads.evaluation import won_by_buy
from val_scout.evaluate.base.direction import chance, compare, rounds_of, verdict
from val_scout.evaluate.base.study import Study
from val_scout.schemas.checks.evaluation import FeatureNote
from val_scout.schemas.enums import AccuracyKind

if TYPE_CHECKING:
    from val_scout.dao.store import Store

PRIOR = 100
LABEL = (
    "round win rate by buy: teams above or below all teams on the same buy stayed so in their next "
    "series, and the team's rate on the buy shrunk with 100 rounds forecasts the rounds"
)


class Economy(Study[FeatureNote]):
    name = "economy"
    hackathon_only = True

    def run(self, store: Store) -> FeatureNote:
        chances = [
            chance(u, f"{u.team}/{buy}", f"{u.team}/{buy}", buy, hits)
            for u, buy, hits in won_by_buy(store)
        ]
        compared = compare(chances, PRIOR, rounds_of(store))
        return verdict(compared, AccuracyKind.overview_economy, LABEL)
