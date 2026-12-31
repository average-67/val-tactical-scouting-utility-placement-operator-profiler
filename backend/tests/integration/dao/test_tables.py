import psycopg
from sqlalchemy import ARRAY, Boolean, DateTime, Double, Integer, String
from sqlalchemy.dialects.postgresql import JSONB

from val_scout.dao import tables as t
from vantage_database import migrate
from vantage_database.throwaway import database

WHOLE = {"int2", "int4", "int8"}
FITS = {
    Integer: WHOLE,
    Double: WHOLE | {"float4", "float8"},
    String: {"text"},
    Boolean: {"bool"},
    DateTime: {"timestamptz"},
    ARRAY: {"_text", "_float4", "_int4"},
    JSONB: {"jsonb"},
}
COLUMNS = """
select table_schema, table_name, column_name, udt_name from information_schema.columns
where table_schema = 'api' or (table_schema, table_name) = ('data_loading', 'evaluations')
"""


def test_the_declared_tables_match_the_views_of_a_migrated_database(postgres: str) -> None:
    with database(postgres) as url:
        migrate(url)
        with psycopg.connect(url) as db:
            found = db.execute(COLUMNS).fetchall()
    real: dict[str, dict[str, str]] = {}
    for schema, table, column, kind in found:
        real.setdefault(f"{schema}.{table}", {})[column] = kind
    declared = {table.fullname: table for table in t.metadata.tables.values()}
    stored = "data_loading.evaluations"
    real[stored] = {k: v for k, v in real[stored].items() if k in declared[stored].columns}

    assert {name: set(table.columns.keys()) for name, table in declared.items()} == {
        name: set(columns) for name, columns in real.items()
    }
    unfit = [
        f"{name}.{c.name} is {real[name][c.name]}, declared {c.type}"
        for name, table in declared.items()
        for c in table.columns
        if real[name][c.name] not in FITS[type(c.type)]
    ]
    assert unfit == []
