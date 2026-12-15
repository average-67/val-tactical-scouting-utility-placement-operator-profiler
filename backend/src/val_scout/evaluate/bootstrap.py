# The bootstrap behind every held-out test: 95% intervals from a seeded resample over keys
# (teams, or whole series).

import random
import statistics
from typing import TYPE_CHECKING, NamedTuple

if TYPE_CHECKING:
    from collections.abc import Callable, Mapping, Sequence

DRAWS = 1000
SEED = 2026


class Found(NamedTuple):
    value: float | None
    low: float | None
    high: float | None
    teams: frozenset
    baseline: float | None = None
    counts: tuple[int, int, int, int] | None = None  # share_gain: team x, n; baseline x, n

    def with_counts(self, counts: tuple[int, int, int, int]) -> Found:
        return self._replace(counts=counts)


def _round(value: float | None) -> float | None:
    return None if value is None else round(value, 3)


def resampled[K: str, T](
    items: Mapping[K, T], stat: Callable[[list[T]], float | None], baseline: float | None = None
) -> Found:
    found = [items[k] for k in sorted(items)]  # the draws must not follow the query order
    value = stat(found) if found else None
    low = high = None
    if value is not None:
        rng = random.Random(SEED)  # noqa: S311 - a seeded resample, not a secret
        draws = [stat(rng.choices(found, k=len(found))) for _ in range(DRAWS)]
        kept = [d for d in draws if d is not None]
        if len(kept) > 1:
            cuts = statistics.quantiles(kept, n=40)
            low, high = cuts[0], cuts[-1]
    return Found(_round(value), _round(low), _round(high), frozenset(items), _round(baseline))


def share_gain[K: str](teams: Mapping[K, Sequence[int]]) -> Found:
    found = {t: s for t, s in teams.items() if s[1] and s[3]}

    def gain(shares: list[Sequence[int]]) -> float:
        hit, total, baseline_x, baseline_n = (sum(s[i] for s in shares) for i in range(4))
        return hit / total - baseline_x / baseline_n

    x, n, bx, bn = (sum(s[i] for s in found.values()) for i in range(4))
    return resampled(found, gain, bx / bn if bn else None).with_counts((x, n, bx, bn))
