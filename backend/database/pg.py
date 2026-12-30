"""Talks to PostgreSQL through psql, and keeps the tables up to date with Alembic (migrations/)."""

import os, subprocess, sys
from datetime import datetime
from pathlib import Path

import psycopg

from config import ADDRESS, DATABASE, HOME


def psql(sql: str) -> str:
    r = subprocess.run(
        ["psql", "-qAtX", "-v", "ON_ERROR_STOP=1", "-d", DATABASE],
        input=sql,
        text=True,
        capture_output=True,
    )
    if r.returncode:
        raise RuntimeError(r.stderr.strip()[-1500:])
    return r.stdout


def only_one() -> psycopg.Connection:
    """One update at a time, on whichever computer it runs. The lock is free again when this connection ends, however it ends."""
    c = psycopg.connect(ADDRESS, autocommit=True)
    if not c.execute("select pg_try_advisory_lock(68)").fetchone()[0]:
        c.close()
        sys.exit("Another update is running. Nothing was changed.")
    return c


def patches() -> list[tuple[datetime, str]]:
    """When which patch was played: GRID leaves it out of older matches."""
    rows = psql(
        "select g.started_at, p.game_version from games g join patches p on p.id = g.patch_id"
    )
    return [(datetime.fromisoformat(t), p) for t, p in (x.split("|") for x in rows.splitlines())]


def migration_files() -> list[Path]:
    return sorted((HOME / "migrations/versions").glob("[0-9]*"))


def migrate(*more: Path) -> None:
    """Runs every change to the tables that has not run yet, then makes all views new. `more`: other folders with changes, for tests."""
    from alembic import command
    from alembic.config import Config

    c = Config(HOME / "alembic.ini")
    if more:
        c.set_main_option("path_separator", "os")
        c.set_main_option(
            "version_locations", os.pathsep.join(map(str, (HOME / "migrations/versions", *more)))
        )
    command.upgrade(c, "head")
