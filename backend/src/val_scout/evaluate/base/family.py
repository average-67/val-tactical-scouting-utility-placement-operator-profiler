from typing import TYPE_CHECKING

from val_scout.core.numbers.evidence import Evidence
from val_scout.evaluate.base.bootstrap import benjamini_hochberg

if TYPE_CHECKING:
    from val_scout.schemas.checks.evaluation import FeatureNote


def settle(notes: list[FeatureNote]) -> list[FeatureNote]:
    passed = benjamini_hochberg([n.p for n in notes])
    return [
        n.model_copy(
            update={
                "evidence": Evidence.untested
                if n.value is None
                else Evidence.repeats
                if ok and n.low is not None and n.low > 0
                else Evidence.history
            }
        )
        for n, ok in zip(notes, passed, strict=True)
    ]
