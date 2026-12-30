"""Do the tables follow our rules? Changes nothing.   python test_standards.py"""

from collections import defaultdict

from pg import psql

TABLES = "pg_class k join pg_namespace n on n.oid = k.relnamespace and n.nspname in ('public', 'events', 'raw', 'data_loading')"
COLUMNS = (
    f"{TABLES} join pg_attribute a on a.attrelid = k.oid and a.attnum > 0 and not a.attisdropped"
)
# a column that ends with _id but has no link, and why
NO_LINK = {
    "load_log_matches.match_id",  # a removed match stays in the log
    "grid_ids.grid_id",  # GRID's number
}
SAME_NAME_OTHER_TYPE = {
    "id",
    "kind",
    "action",
    "status",
}  # small lists have small numbers; every table has its own words
RULES = {
    "a table without a key": f"select relname from {TABLES} where relkind = 'r' and not exists (select 1 from pg_constraint c where c.conrelid = k.oid and contype = 'p')",
    "a table or view without a note": f"select relname from {TABLES} where relkind in ('r', 'v') and obj_description(k.oid) is null",
    "a column without a note": f"select relname || '.' || attname from {COLUMNS} where relkind = 'r' and col_description(k.oid, attnum) is null",
    "a number of something without a link to it": f"""select relname || '.' || attname from {COLUMNS} where relkind = 'r' and attname like '%\\_id'
        and not exists (select 1 from pg_constraint c where c.conrelid = k.oid and c.contype = 'f' and a.attnum = any(c.conkey))""",
    "a link that is not checked": "select conrelid::regclass || ' ' || conname from pg_constraint where not convalidated",
    "a broken index": "select indexrelid::regclass::text from pg_index where not indisvalid",
    "two equal indexes": "select min(indexrelid::regclass::text) from pg_index join pg_class k on k.oid = indrelid join pg_namespace n on n.oid = relnamespace and nspname in ('public', 'events', 'raw', 'data_loading') group by indrelid, indkey::text, coalesce(pg_get_expr(indpred, indrelid), '') having count(*) > 1",
    "a yes or no that does not start with is_ or has_": f"select relname || '.' || attname from {COLUMNS} where atttypid = 'bool'::regtype and attname !~ '^(is|has)_'",
    "a name with is_ or has_ that is not a yes or no": f"select relname || '.' || attname from {COLUMNS} where atttypid <> 'bool'::regtype and attname ~ '^(is|has)_'",
    "a date that does not end with _at": f"select relname || '.' || attname from {COLUMNS} where relkind = 'r' and atttypid in ('timestamptz'::regtype, 'timestamp'::regtype) and attname !~ '_at$'",
    "a name that does not say what it is": f"select relname || '.' || attname from {COLUMNS} where relkind = 'r' and attname in ('number', 'seconds', 'length', 'value', 'data', 'info', 'note', 'state', 'date', 'time', 'score', 'won', 'step', 'round', 'country')",
    "an empty table": "select relid::regclass::text from pg_stat_user_tables where n_live_tup = 0",
    "a kind called something else": f"select relname || '.' || attname from {COLUMNS} where relkind = 'r' and attname in ('type', 'category', 'event', 'verb')",
    "a text column with only a few words, that should be a type": """select format('%s.%s', s.tablename, s.attname) from pg_stats s join information_schema.columns c on (c.table_schema, c.table_name, c.column_name) = (s.schemaname, s.tablename, s.attname)
        where s.schemaname in ('public', 'events') and c.data_type = 'text' and s.n_distinct between 1 and 12 and s.tablename not in ('leagues', 'tournaments', 'patches', 'maps', 'weapons', 'agents') and s.attname not in ('stage', 'group_name')""",
}
wrong = 0
for rule, sql in RULES.items():
    if bad := [x for x in psql(sql).split("\n") if x and x not in NO_LINK]:
        wrong += len(bad)
        print(f"{rule}: {', '.join(bad)}")
types = defaultdict(lambda: defaultdict(list))
for name, kind, table in (
    x.split("|")
    for x in psql(
        f"select attname, format_type(atttypid, null), k.oid::regclass from {COLUMNS} where relkind = 'r'"
    ).splitlines()
):
    types[name][kind].append(table)
number = {"smallint", "integer", "real"}  # as small as the numbers need
for name, kinds in types.items():
    if (
        len(kinds) > 1
        and name not in SAME_NAME_OTHER_TYPE
        and not (set(kinds) <= number and not name.endswith("_id"))
    ):
        wrong += 1
        print(f"one name, two types: {name}: {dict(kinds)}")
print("the tables follow the rules" if not wrong else f"{wrong} WRONG")
raise SystemExit(bool(wrong))
