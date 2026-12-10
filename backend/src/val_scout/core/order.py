# Stable order: ties never depend on insertion order or the hash seed.


from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from collections import Counter


def ranked(counts: Counter | dict, k: int | None = None) -> list[tuple]:
    pairs = sorted(counts.items(), key=lambda kv: (-kv[1], kv[0]))
    return pairs if k is None else pairs[:k]
