from collections import defaultdict
from typing import TYPE_CHECKING

import pytest

if TYPE_CHECKING:
    from psycopg import Connection

SCHEMAS = "('public', 'events', 'raw', 'data_loading')"
TABLES = f"pg_class k join pg_namespace n on n.oid = k.relnamespace and n.nspname in {SCHEMAS}"
COLUMNS = f"""{TABLES} join pg_attribute a
  on a.attrelid = k.oid and a.attnum > 0 and not a.attisdropped"""
COLUMN = "select relname || '.' || attname from"
VAGUE = """('number', 'seconds', 'length', 'value', 'data', 'info', 'note', 'state', 'date', 'time',
  'score', 'won', 'step', 'round', 'country')"""
WITHOUT_LINK = {"load_log_matches.match_id", "grid_ids.grid_id"}
OWN_WORDS = {"id", "kind", "action", "status"}
SMALL_NUMBERS = {"smallint", "integer", "real"}

RULES = {
    "a table has a key": f"""select relname from {TABLES} where relkind = 'r'
      and not exists (select from pg_constraint c where c.conrelid = k.oid and contype = 'p')""",
    "a number of something links to it": f"""{COLUMN} {COLUMNS}
      where relkind = 'r' and attname like '%\\_id' and not exists (
        select from pg_constraint c
        where c.conrelid = k.oid and c.contype = 'f' and a.attnum = any(c.conkey))""",
    "every link is checked": f"""select conname from {TABLES}
      join pg_constraint c on c.conrelid = k.oid where not convalidated""",
    "no two indexes are equal": f"""select min(indexrelid::regclass::text)
      from {TABLES} join pg_index i on i.indrelid = k.oid
      group by indrelid, indkey::text, coalesce(pg_get_expr(indpred, indrelid), '')
      having count(*) > 1""",
    "a yes or no starts with is_ or has_": f"""{COLUMN} {COLUMNS}
      where atttypid = 'bool'::regtype and attname !~ '^(is|has)_'""",
    "is_ and has_ are a yes or no": f"""{COLUMN} {COLUMNS}
      where atttypid <> 'bool'::regtype and attname ~ '^(is|has)_'""",
    "a time ends with _at": f"""{COLUMN} {COLUMNS} where relkind = 'r'
      and atttypid in ('timestamptz'::regtype, 'timestamp'::regtype) and attname !~ '_at$'""",
    "a name says what it is": f"{COLUMN} {COLUMNS} where relkind = 'r' and attname in {VAGUE}",
    "what sort of thing it is, is called kind": f"""{COLUMN} {COLUMNS}
      where relkind = 'r' and attname in ('type', 'category', 'event', 'verb')""",
}


@pytest.mark.parametrize("rule", RULES)
def test_every_table_follows_the_rule(db: Connection, rule: str) -> None:
    found = {row[0] for row in db.execute(RULES[rule].encode())}
    assert found - WITHOUT_LINK == set()


def test_one_name_means_one_type(db: Connection) -> None:
    types: dict[str, set[str]] = defaultdict(set)
    columns = f"select attname, format_type(atttypid, null) from {COLUMNS} where relkind = 'r'"
    for name, kind in db.execute(columns):
        types[name].add(kind)
    mixed = {
        name: kinds
        for name, kinds in types.items()
        if len(kinds) > 1
        and name not in OWN_WORDS
        and (not kinds <= SMALL_NUMBERS or name.endswith("_id"))
    }
    assert mixed == {}
