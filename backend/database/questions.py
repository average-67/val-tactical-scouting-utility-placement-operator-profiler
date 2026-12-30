"""Opens PostgreSQL for the pages, and holds the named questions of questions.sql."""

import re, time
from functools import cache

from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

from config import DATABASE, HOME


@cache
def pool() -> ConnectionPool:
    # read only: a page can never change the data; every question is prepared on first use
    return ConnectionPool(
        DATABASE if "://" in DATABASE else f"dbname='{DATABASE}'",
        min_size=2,
        max_size=8,
        open=True,
        kwargs={
            "autocommit": True,
            "prepare_threshold": 0,
            "row_factory": dict_row,
            "options": "-c default_transaction_read_only=on -c statement_timeout=10000",
        },
    )


def named() -> dict[str, str]:
    text = (HOME / "questions.sql").read_text(encoding="utf-8")
    parts = re.split(r"^-- name: (.+)$", text, flags=re.M)[1:]
    return {
        n.strip(): re.sub(
            r"(?<!:):(team|year)\b", r"%(\1)s", q.strip().rstrip(";").replace("%", "%%")
        )
        for n, q in zip(parts[::2], parts[1::2])
    }


def ask(sql: str, values: dict) -> tuple[list[dict], float]:
    with pool().connection() as c:
        t = time.perf_counter()
        rows = c.execute(sql, values or None).fetchall()
        return rows, (time.perf_counter() - t) * 1000


def columns() -> dict[str, set[str]]:
    rows, _ = ask(
        """select case n.nspname when 'public' then c.relname else n.nspname || '.' || c.relname end as name, array_agg(a.attname::text) cols
        from pg_class c join pg_namespace n on n.oid = c.relnamespace join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
        where n.nspname in ('public', 'events') and c.relkind in ('r', 'v') group by 1""",
        {},
    )
    return {r["name"]: set(r["cols"]) for r in rows}
