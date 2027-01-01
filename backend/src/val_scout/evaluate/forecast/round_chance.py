from collections import defaultdict
from typing import TYPE_CHECKING

from val_scout.core.numbers.evidence import Evidence, Share
from val_scout.core.numbers.rating import BAND_KEYS, band_of
from val_scout.evaluate.base.bootstrap import share_gain
from val_scout.evaluate.base.notes import feature_note, repeat_note
from val_scout.evaluate.base.study import Study
from val_scout.schemas.checks.evaluation import FeatureNote
from val_scout.schemas.enums import AccuracyKind, HabitTest
from val_scout.schemas.matchup.rating import WinBand
from val_scout.services.rounds.round_strip import called

if TYPE_CHECKING:
    from collections.abc import Iterable

    from val_scout.dao.store import Store
    from val_scout.services.rounds.round_strip import Called

LABEL = (
    "chance to win a round from the side, both buys and the score, from earlier days, against the "
    "side that wins more rounds"
)
EVEN = 0.5


def score(rounds: Iterable[Called]) -> tuple[FeatureNote, list[WinBand]]:
    out: dict[int, list[int]] = defaultdict(lambda: [0, 0, 0, 0])
    bands: dict[str, list[int]] = {key: [0, 0] for key in BAND_KEYS}
    games: set[int] = set()
    for series, key, won, p, side in rounds:
        row = out[series]
        row[0] += (p > EVEN) == won
        row[1] += 1
        row[2] += (side > EVEN) == won
        row[3] += 1
        cell = bands[band_of(p)]
        cell[0] += won
        cell[1] += 1
        games.add(key[0])
    found = share_gain(out)
    note = repeat_note(HabitTest.share_gain, found.without_p(), teams=0, maps=len(games))
    evidence = Evidence.estimated if found.low and found.low > 0 else Evidence.history
    return (
        feature_note(note, AccuracyKind.round_chance, LABEL).model_copy(
            update={"evidence": evidence}
        ),
        [
            WinBand(band=f"band_{key}", rate=Share(count=x, total=n))
            for key, (x, n) in bands.items()
            if n
        ],
    )


class RoundChance(Study[tuple[FeatureNote, list[WinBand]]]):
    name = "round_chance"
    hackathon_only = True

    def run(self, store: Store) -> tuple[FeatureNote, list[WinBand]]:
        return score(called(store))
