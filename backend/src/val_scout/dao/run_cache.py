# Reads of the build database kept for one export run, keyed by its connection. Each one is
# registered with `per_run`, so `clear` empties all of them and no list is kept by hand.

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


# A read that many queries join is stored once as a temporary table of the connection: DuckDB
# would compute a subquery again inside every query that joins it.
def stored(conn: Connection, name: str, query: SelectBase) -> Table:
    made = CreateTableAs(query, name, temporary=True)
    conn.execute(DropTable(made.table, if_exists=True))
    conn.execute(made)
    return made.table
