import os
from pathlib import Path

import psycopg
from alembic import context
from sqlalchemy import create_engine
from sqlalchemy.pool import NullPool

HOME = Path(__file__).resolve().parents[1]
MADE_NEW = ("views.sql", "api.sql", "server.sql")
START = "set local client_min_messages = warning; create schema if not exists data_loading;"
DROP_VIEWS = """
do $$
declare v record;
begin
  for v in select viewname from pg_views where schemaname = 'public'
  loop execute format('drop view if exists public.%I cascade', v.viewname); end loop;
end $$;
"""

url = context.config.attributes.get("url") or os.environ["DATABASE_URL"]
engine = create_engine(
    "postgresql+psycopg://", creator=lambda: psycopg.connect(url), poolclass=NullPool
)
with engine.begin() as connection:
    context.configure(
        connection=connection,
        version_table_schema="data_loading",
        run=connection.connection.cursor().execute,
    )
    run = context.get_context().opts["run"]
    with context.begin_transaction():
        run(START)
        run(DROP_VIEWS)
        context.run_migrations()
        for name in MADE_NEW:
            run((HOME / "sql" / name).read_text(encoding="utf-8"))
