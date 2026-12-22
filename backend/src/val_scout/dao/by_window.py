from collections.abc import Callable, Collection, Hashable
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from sqlalchemy import Connection


# `read(conn, scope, windows)`: `prepare` reads a job's windows in one go; any other window is read
# when first asked, so an answer never depends on what was prepared.
class ByWindow[S: Hashable, R]:
    def __init__(self, read: Callable[[Connection, S, list[str]], dict[str, R]]) -> None:
        self.read = read
        self.found: dict[tuple[Connection, S], dict[str, R]] = {}

    def prepare(self, conn: Connection, scope: S, windows: Collection[str]) -> None:
        held = self.found.setdefault((conn, scope), {})
        missing = sorted(set(windows) - held.keys())
        if missing:
            held.update(self.read(conn, scope, missing))

    def __call__(self, conn: Connection, scope: S, window: str) -> R:
        self.prepare(conn, scope, [window])
        return self.found[conn, scope][window]

    def cache_clear(self) -> None:
        self.found.clear()
