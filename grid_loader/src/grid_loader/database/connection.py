from contextlib import contextmanager
from typing import TYPE_CHECKING, Any, LiteralString

import psycopg

if TYPE_CHECKING:
    from collections.abc import Generator

    from psycopg import Connection
    from psycopg.sql import Composed

type Query = LiteralString | Composed

LOCK = 68


class BusyError(RuntimeError):
    pass


@contextmanager
def only_one(url: str) -> Generator[Connection]:
    with psycopg.connect(url, autocommit=True) as db:
        db.execute("set client_min_messages = warning; set time zone 'UTC'")
        if not value(db, "select pg_try_advisory_lock(%s)", LOCK):
            msg = "Another update is running. Nothing was changed."
            raise BusyError(msg)
        try:
            yield db
        finally:
            if not db.closed:
                db.execute("select pg_advisory_unlock(%s)", (LOCK,))


def value(db: Connection, query: Query, *parameters: object) -> Any:
    found = db.execute(query, parameters).fetchone()
    return found[0] if found else None


def column(db: Connection, query: Query, *parameters: object) -> list[Any]:
    return [row[0] for row in db.execute(query, parameters)]
