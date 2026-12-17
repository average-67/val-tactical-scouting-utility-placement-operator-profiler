# Reads of the build database kept for one export run, keyed by its connection. Each one is
# registered with `per_run`, so `clear` empties all of them and no list is kept by hand.

from collections.abc import Callable, Collection, Hashable
from typing import TYPE_CHECKING, Protocol

from sqlalchemy.schema import CreateTableAs, DropTable

if TYPE_CHECKING:
    from sqlalchemy import Connection, SelectBase, Table


class Clearable(Protocol):
    def cache_clear(self) -> None: ...


_READS: list[Clearable] = []


def per_run[C: Clearable](read: C) -> C:
    _READS.append(read)
    return read


def clear() -> None:
    for read in _READS:
        read.cache_clear()


# A read that is keyed by window, for one scope (a map, a weapon and map): `read(conn, scope,
# windows)` gives each window's rows. `prepare` reads the windows a job covers in one go and the
# job then holds only those; any other window is read when first asked, so an answer never
# depends on what was prepared.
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


# A read that many queries join is stored once as a temporary table of the connection: DuckDB
# would compute a subquery again inside every query that joins it.
def stored(conn: Connection, name: str, query: SelectBase) -> Table:
    made = CreateTableAs(query, name, temporary=True)
    conn.execute(DropTable(made.table, if_exists=True))
    conn.execute(made)
    return made.table
