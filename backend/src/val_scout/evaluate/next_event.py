# A team's top choice from its earlier events, tried in its next event against the league's.

from collections import defaultdict
from typing import TYPE_CHECKING, Protocol

from val_scout.evaluate.bootstrap import ratio, resampled
from val_scout.evaluate.family import settle
from val_scout.evaluate.notes import feature_note, repeat_note
from val_scout.schemas.enums import HabitTest

if TYPE_CHECKING:
    from collections.abc import Iterable

    from val_scout.schemas.evaluation import FeatureNote


class Trial(Protocol):
    @property
    def team(self) -> str: ...
    @property
    def series(self) -> str: ...
    @property
    def hit(self) -> int: ...
    @property
    def league_hit(self) -> int: ...
    @property
    def n(self) -> int: ...


def gain_note(trials: Iterable[Trial], key: str, label: str) -> list[FeatureNote]:
    by_series: dict[str, tuple[int, int]] = defaultdict(lambda: (0, 0))
    teams: set[str] = set()
    hits = rival = total = 0
    for t in trials:
        gain, n = by_series[t.series]
        by_series[t.series] = (gain + t.hit - t.league_hit, n + t.n)
        teams.add(t.team)
        hits += t.hit
        rival += t.league_hit
        total += t.n
    note = repeat_note(
        HabitTest.share_gain,
        resampled(by_series, ratio).with_counts((hits, total, rival, total)),
        teams=len(teams),
    )
    return settle([feature_note(note, key, label)])
