from typing import TYPE_CHECKING

from sqlalchemy.schema import CreateTableAs, DropTable

if TYPE_CHECKING:
    from sqlalchemy import Connection, SelectBase, Table


# A read that many queries join is stored once as a temporary table of the connection: DuckDB
# would compute a subquery again inside every query that joins it.
def stored(conn: Connection, name: str, query: SelectBase) -> Table:
    made = CreateTableAs(query, name, temporary=True)
    conn.execute(DropTable(made.table, if_exists=True))
    conn.execute(made)
    return made.table
