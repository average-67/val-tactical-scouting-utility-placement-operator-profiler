from collections import Counter
from typing import TYPE_CHECKING

from val_scout.core.numbers.evidence import Share
from val_scout.evaluate.base.study import Study
from val_scout.schemas.enums import Weapon
from val_scout.services.operator import timing

if TYPE_CHECKING:
    from val_scout.dao.store import Store


class OperatorCurve(Study[list[Share]]):
    name = "operator_curve"

    def run(self, store: Store) -> list[Share]:
        total: Counter[timing.Seen] = Counter()
        for found in timing.stances(store).values():
            total.update(found)
        return timing.stood(total, Weapon.operator)
