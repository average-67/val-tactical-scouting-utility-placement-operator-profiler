from collections import defaultdict
from typing import TYPE_CHECKING, Protocol

if TYPE_CHECKING:
    from collections.abc import Iterator, Sequence
    from datetime import datetime


class Dated(Protocol):
    @property
    def event(self) -> str: ...
    @property
    def at(self) -> datetime: ...


def by_event[R: Dated](played: Sequence[R]) -> Iterator[tuple[Sequence[R], list[R]]]:
    events: dict[str, list[R]] = defaultdict(list)
    for r in played:
        events[r.event].append(r)
    seen = 0
    for _, here in sorted(events.items(), key=lambda e: (e[1][0].at, e[0])):
        start = seen
        while seen < len(played) and played[seen].at < here[0].at:
            seen += 1
        yield played[start:seen], here
