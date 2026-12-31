from collections import defaultdict
from typing import TYPE_CHECKING

from val_scout.dao.reads.evaluation import units
from val_scout.dao.reads.rounds import flashes, round_facts
from val_scout.evaluate.base.bootstrap import share_gain
from val_scout.evaluate.base.notes import feature_note, judged, repeat_note
from val_scout.evaluate.base.study import Study
from val_scout.schemas.checks.evaluation import FeatureNote
from val_scout.schemas.enums import AccuracyKind, HabitTest

if TYPE_CHECKING:
    from val_scout.dao.store import Store

LABEL = (
    "first duels won with a teammate's flash, against first duels won without one (two sets of "
    "rounds)"
)


class FirstDuels(Study[FeatureNote]):
    name = "first_duels"
    hackathon_only = True

    def run(self, store: Store) -> FeatureNote:
        facts, flashed = round_facts(store), flashes(store)
        out: dict[int, list[int]] = defaultdict(lambda: [0, 0, 0, 0])
        for u in units(store):
            for number, r in facts.get(u.pair, {}).items():
                if r.opening_at is None:
                    continue
                duelist = r.opening_killer if r.opening_won else r.opening_victim
                thrown = flashed.get((u.game, number, u.team), ())
                at = 0 if any(player != duelist for player, _ in thrown) else 2
                out[u.series][at] += bool(r.opening_won)
                out[u.series][at + 1] += 1
        note = repeat_note(HabitTest.share_gain, share_gain(out).without_p(), teams=0)
        return judged(feature_note(note, AccuracyKind.overview_duels, LABEL))
