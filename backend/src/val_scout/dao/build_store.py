import os
import tempfile
from itertools import batched
from typing import TYPE_CHECKING, Any
from typing import cast as typing_cast

from sqlalchemy import String, cast, func, select

from val_scout.dao.build_schema import metadata as build_metadata
from val_scout.dao.engine import connect

if TYPE_CHECKING:
    from collections.abc import Iterable, Mapping, Sequence
    from pathlib import Path

    from sqlalchemy import Engine, MetaData, Table

CHUNK = 100_000  # rows handed to the appender at a time, so a table is never held twice

# the build columns that hold GRID IDs: what the leak scan must never find in the app database
RAW_IDS = {
    "games": ("game_id", "series_id", "team1_id", "team2_id", "winner_team_id"),
    "game_team": ("team_id", "opp_id"),
    "rosters": ("player_id", "team_id"),
    "players": ("player_id",),
    "vetoes": ("team_id",),
}


# Rows must follow table column order; omitted tables stay empty.
# DuckDB's appender loads millions of rows in bulk; per-row inserts would take an hour.
def write(
    tables: Mapping[str, Iterable[Sequence[object]]],
    out: Path,
    metadata: MetaData = build_metadata,
) -> dict[str, int]:
    out.parent.mkdir(parents=True, exist_ok=True)
    fd, name = tempfile.mkstemp(prefix=f".{out.name}.", suffix=".tmp", dir=out.parent)
    tmp = type(out)(name)
    os.close(fd)
    try:
        tmp.unlink()
        engine = connect(tmp, read_only=False)
        try:
            metadata.drop_all(engine)
            metadata.create_all(engine)
            with engine.begin() as db:
                # duckdb_engine's wrapper of the DuckDB connection, untyped
                raw = typing_cast("Any", db.connection.driver_connection)
                for table in metadata.sorted_tables:
                    if table.name in tables:
                        appender = raw.appender(table.name)
                        for chunk in batched(
                            _in_key_order(table, tables[table.name]), CHUNK, strict=False
                        ):
                            appender.append_rows(chunk)
                        appender.flush()
            with engine.connect() as db:
                counts = {
                    t.name: db.execute(select(func.count()).select_from(t)).scalar_one()
                    for t in metadata.sorted_tables
                }
        finally:
            engine.dispose()
        tmp.replace(out)
        return counts
    finally:
        tmp.unlink(missing_ok=True)


# Rows go in primary key order: the min-max statistics of the key columns then narrow a lookup by
# key to the rows that hold it (an answer read took 12 ms on an unsorted table, under 1 ms sorted).
def _in_key_order(table: Table, rows: Iterable[Sequence[object]]) -> Iterable[Sequence[object]]:
    names = [c.name for c in table.columns]
    at = [names.index(c.name) for c in table.primary_key.columns]
    return sorted(rows, key=lambda r: tuple(r[i] for i in at)) if at else rows


def grid_ids(build: Engine) -> set[str]:
    ids: set[str] = set()
    with build.connect() as db:
        for name, columns in RAW_IDS.items():
            table = build_metadata.tables[name]
            query = select(*(cast(table.c[c], String) for c in columns))
            ids |= {str(v) for row in db.execute(query) for v in row if v is not None}
    return ids
