from typing import TYPE_CHECKING, Any
from typing import cast as typing_cast

from sqlalchemy import String, cast, func, select, text

from val_scout.dao.build_schema import metadata as build_metadata
from val_scout.dao.engine import connect

if TYPE_CHECKING:
    from collections.abc import Iterable, Mapping, Sequence
    from pathlib import Path

    from sqlalchemy import Engine, MetaData

# the build columns that hold GRID IDs: what the leak scan must never find in the app database
RAW_IDS = {
    "games": ("game_id", "series_id", "team1_id", "team2_id", "winner_team_id"),
    "game_team": ("team_id", "opp_id"),
    "rosters": ("player_id", "team_id"),
    "players": ("player_id",),
    "vetoes": ("team_id",),
}


# Replaces every table of `metadata` with its rows (table name -> rows in the table's column
# order; a table not given stays empty). Returns rows per table. DuckDB's appender loads them in
# bulk through the SQLAlchemy connection: millions of rows, where an INSERT per row would take an
# hour. `zstd`: every column compressed with zstd (the app database ships with the deploy).
def write(
    tables: Mapping[str, Iterable[Sequence[object]]],
    out: Path,
    metadata: MetaData = build_metadata,
    *,
    zstd: bool = False,
) -> dict[str, int]:
    out.parent.mkdir(parents=True, exist_ok=True)
    engine = connect(out, read_only=False)
    try:
        metadata.drop_all(engine)
        metadata.create_all(engine)
        with engine.begin() as db:
            if zstd:
                db.execute(text("SET force_compression = 'zstd'"))
            # duckdb_engine's wrapper of the DuckDB connection, untyped
            raw = typing_cast("Any", db.connection.driver_connection)
            for table in metadata.sorted_tables:
                if table.name in tables:
                    appender = raw.appender(table.name)
                    appender.append_rows(tables[table.name])
                    appender.flush()
        with engine.connect() as db:
            return {
                t.name: db.execute(select(func.count()).select_from(t)).scalar_one()
                for t in metadata.sorted_tables
            }
    finally:
        engine.dispose()


def grid_ids(build: Engine) -> set[str]:
    ids: set[str] = set()
    with build.connect() as db:
        for name, columns in RAW_IDS.items():
            table = build_metadata.tables[name]
            query = select(*(cast(table.c[c], String) for c in columns))
            ids |= {str(v) for row in db.execute(query) for v in row if v is not None}
    return ids
