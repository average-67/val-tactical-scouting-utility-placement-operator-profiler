from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.evidence import Evidence
from val_scout.services import site_read

if TYPE_CHECKING:
    from val_scout.schemas.spots import Spot, SpotsOut


class Marks(NamedTuple):
    site: site_read.Markers = site_read.NO_MARKERS
    timing: Evidence = Evidence.history
    concentration: Evidence = Evidence.history
    card: Evidence = Evidence.history
    aim: Evidence = Evidence.history


NO_MARKS = Marks()


def marked(spot: Spot, marks: Marks) -> Spot:
    update = {}
    if spot.concentration:
        update["concentration"] = spot.concentration.model_copy(
            update={"evidence": marks.concentration}
        )
    if spot.check:
        update["check"] = spot.check.model_copy(update={"evidence": marks.card})
    if spot.aim:
        update["aim"] = spot.aim.model_copy(update={"evidence": marks.aim})
    return spot.model_copy(update=update) if update else spot


def spots_marked(model: SpotsOut | None, marks: Marks) -> SpotsOut | None:
    if model is None:
        return None
    return model.model_copy(update={"spots": [marked(s, marks) for s in model.spots]})
