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
    counts: tuple[int, int, int, int] | None = None  # team x, n; baseline x, n
    p: float | None = None

    def with_counts(self, counts: tuple[int, int, int, int]) -> Found:
        return self._replace(counts=counts)


# squared error of a forecast `p` over `n` chances of which `x` came true
def brier(p: float, x: int, n: int) -> float:
    return x * (1 - p) ** 2 + (n - x) * p * p


def _round(value: float | None) -> float | None:
    return None if value is None else round(value, 3)


def resampled[K: str, T](
    items: Mapping[K, T], stat: Callable[[list[T]], float | None], baseline: float | None = None
) -> Found:
    found = [items[k] for k in sorted(items)]  # the draws must not follow the query order
    value = stat(found) if found else None
    low = high = p = None
    if value is not None:
        rng = random.Random(SEED)  # noqa: S311 - a seeded resample, not a secret
        draws = [stat(rng.choices(found, k=len(found))) for _ in range(DRAWS)]
        kept = [d for d in draws if d is not None]
        if len(kept) > 1:
            cuts = statistics.quantiles(kept, n=40)
            low, high = cuts[0], cuts[-1]
            below = sum(d <= 0 for d in kept)
            above = sum(d >= 0 for d in kept)
            p = min(1.0, 2 * (min(below, above) + 1) / (len(kept) + 1))
    return Found(_round(value), _round(low), _round(high), frozenset(items), _round(baseline), p=p)


def benjamini_hochberg(ps: list[float | None], q: float = 0.05) -> list[bool]:
    order = sorted((p, i) for i, p in enumerate(ps) if p is not None)
    cut = max((k for k, (p, _) in enumerate(order, 1) if p <= q * k / len(order)), default=0)
    passed = {i for _, i in order[:cut]}
    return [i in passed for i in range(len(ps))]


def share_gain[K: str](teams: Mapping[K, Sequence[int]]) -> Found:
    found = {t: s for t, s in teams.items() if s[1] and s[3]}

    def gain(shares: list[Sequence[int]]) -> float:
        hit, total, baseline_x, baseline_n = (sum(s[i] for s in shares) for i in range(4))
        return hit / total - baseline_x / baseline_n

    x, n, bx, bn = (sum(s[i] for s in found.values()) for i in range(4))
    return resampled(found, gain, bx / bn if bn else None).with_counts((x, n, bx, bn))
