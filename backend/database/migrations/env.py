"""Alembic runs this: the changes to the tables that have not run yet, then all views new. One step: all or nothing.

from Python:    pg.migrate()        (every update does it)
by hand:        uv run alembic upgrade head      or  history, current
"""

import re, sys
from pathlib import Path

import psycopg
from alembic import context
from sqlalchemy import create_engine, pool

HOME = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(HOME))
from config import DATABASE


def notes(text: str) -> str:
    """The notes in the .sql files become comments in the database, so every tool can show them."""
    out, table, above = [], None, []
    say = lambda what, note: out.append(
        f"comment on {what} is '{note.replace(chr(39), chr(39) * 2)}';"
    )
    for line in text.splitlines():
        if line.startswith("-- "):
            above.append(line[3:])
            continue
        if m := re.match(r"create (table|view) ([\w.]+)", line):
            table = m[2] if m[1] == "table" else None
            if above:
                say(f"{m[1]} {m[2]}", " ".join(above))
        elif m := re.match(r"alter table ([\w.]+)$", line):
            table = m[1]
        elif (
            table
            and (m := re.match(r"  (?:add column )?(\w+) .*?-- (.+)$", line))
            and m[1] not in ("primary", "unique", "foreign", "check", "add")
        ):
            say(f"column {table}.{m[1]}", m[2])
        if line.endswith(";") or not line:
            table = None
        above = []
    return "\n".join(out)


engine = create_engine(
    "postgresql+psycopg://",
    creator=lambda: psycopg.connect(DATABASE if "://" in DATABASE else f"dbname='{DATABASE}'"),
    poolclass=pool.NullPool,
)
with engine.begin() as c:

    def run(text: str) -> None:  # a whole file at once, without looking for :names or %s in it
        c.connection.cursor().execute(text + notes(text))

    context.configure(connection=c, version_table_schema="pipeline", run=run)
    with context.begin_transaction():
        run("set local client_min_messages = warning; create schema if not exists pipeline;")
        # views hold no data: drop and make them again, so a new column shows up in them and an old one can go
        run("""do $$ declare v record; begin for v in select viewname from pg_views where schemaname = 'public'
            loop execute format('drop view if exists public.%I cascade', v.viewname); end loop; end $$;""")
        context.run_migrations()
        for f in ("views.sql", "server.sql", "notes.sql"):
            run((HOME / f).read_text(encoding="utf-8"))
