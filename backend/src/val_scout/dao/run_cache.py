# `per_run` registers each cache, so `clear` empties all of them.

from typing import Protocol


class Clearable(Protocol):
    def cache_clear(self) -> None: ...


_READS: list[Clearable] = []


def per_run[C: Clearable](read: C) -> C:
    _READS.append(read)
    return read


def clear() -> None:
    for read in _READS:
        read.cache_clear()
