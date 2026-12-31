from typing import TYPE_CHECKING

from val_scout.dao.reads.evaluation import units
from val_scout.evaluate.base.series_holdout import holdout, row_of
from val_scout.schemas.enums import Weapon
from val_scout.services.operator import timing

if TYPE_CHECKING:
    from val_scout.dao.store import Store
    from val_scout.schemas.checks.evaluation import RepeatNote

PRIOR = 100
WINDOW_LEAST = 8


def operator_windows(store: Store) -> RepeatNote:
    seen = timing.stances(store)
    found = []
    for u in units(store):
        for i, rate in enumerate(timing.stood(seen.get(u.pair, {}), Weapon.operator)):
            if rate.total:
                hits = (rate.count, rate.total)
                found.append(row_of(u, f"{u.team}/{u.map}/{i}", f"{u.map}/{i}", hits))
    return holdout(found, PRIOR, WINDOW_LEAST)
