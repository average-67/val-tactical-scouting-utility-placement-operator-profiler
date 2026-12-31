from typing import TYPE_CHECKING, Any

from psycopg import sql

from grid_loader.rows.tables import LISTS, MATCHES

if TYPE_CHECKING:
    from collections.abc import Iterable

    from psycopg import Connection
    from psycopg.sql import Composed, Identifier

    from grid_loader.rows.tables import Rows

TABLES = LISTS | MATCHES


class Staging:
    def __init__(self, db: Connection) -> None:
        self.db = db
        for name in TABLES.values():
            db.execute(sql.SQL("create temp table {} (like {})").format(staged(name), table(name)))

    def add(self, rows: Rows) -> None:
        for kind, found in rows.items():
            if found:
                self._copy(TABLES[kind], kind, found)

    def ready(self) -> None:
        for name in TABLES.values():
            self.db.execute(sql.SQL("analyze {}").format(staged(name)))

    def _copy(self, name: str, kind: type[Any], rows: Iterable[tuple]) -> None:
        query = sql.SQL("copy {} ({}) from stdin").format(staged(name), columns(kind))
        with self.db.cursor() as cursor, cursor.copy(query) as copy:
            for row in rows:
                copy.write_row(row)


def table(name: str) -> Identifier:
    return sql.Identifier(*name.split("."))


def staged(name: str) -> Identifier:
    return sql.Identifier("pg_temp", f"new_{name.replace('.', '_')}")


def columns(kind: type[Any], of: str | None = None) -> Composed:
    names = [sql.Identifier(of, c) if of else sql.Identifier(c) for c in kind._fields]
    return sql.SQL(", ").join(names)
