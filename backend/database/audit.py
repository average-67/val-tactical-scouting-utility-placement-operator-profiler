"""Is everything saved, and saved right? Changes nothing.   python audit.py

1. every row the reader found in the match files is here, or it is said how many are not
2. every value read back from PostgreSQL is the value that was made from the files
3. columns that are always empty, or always the same
"""

import json, sys, tempfile
from datetime import datetime

from config import WORK
from pg import psql
from stage import Stage
from sync import staged

# our table: the reader's table, how it names the game, and what is left out on purpose
SOURCES = {
    "events.kills": "b.kills",
    "events.damage": "b.damage_events",
    "events.casts": "b.casts",
    "events.spike": "(select game_id from b.plants union all select game_id from b.defuses union all select game_id from b.spike_events)",
    "events.other_deaths": "(select * from e.life where kind in ('own death', 'team kill'))",
    "events.revives": "(select * from e.life where kind in ('revived', 'self revived'))",
    "events.orbs": "b.orb_captures",
    "rounds": "(select distinct game_id, round from b.rounds)",
    "team_rounds": "b.rounds",
    "player_rounds": "(select distinct game, round, player from f.player_rounds)",
    "player_round_weapons": "(select distinct game, round, player, unnest(json_keys(numbers::json->'weaponKills')) from f.player_rounds)",
    "player_round_abilities": "(select game_id, unnest(split(unused, ',')) from b.loadouts where unused <> '')",
    "events.movement": "e.movement",
}
CSV = """delim = ',', quote = '"', escape = '"'"""
wrong = 0
with tempfile.TemporaryDirectory(dir=WORK) as tmp:
    s = Stage()
    lists, tables = staged(s)
    q = s.q

    print("1. rows found in the files, rows here")
    for name, source in SOURCES.items():
        cols = [c[0] for c in s.db.execute(f"select * from {source} limit 0").description]
        found = q(
            f"select count(*) from {source} x where {'game_id' if 'game_id' in cols else 'game'} in (select game from g)"
        )[0][0]
        here = int(psql(f"select count(*) from {name}"))
        print(
            f"   {name:24} {found:9,} {here:9,}"
            + ("" if found == here else f"   {found - here:+,} not here")
        )

    lost = int(psql("select count(*) from matches where excluded_reason = 'missing here'"))
    wrong += lost
    print(f"   matches GRID has complete, but not here: {lost}")
    gone = q(
        "select count(distinct f.game) from f.team_games f where (numbers::json->>'won')::boolean and sid in (select series from g) and game not in (select game from g)"
    )[0][0]
    wrong += gone
    print(f"   games with a winner that their match does not have here: {gone}")
    print(
        f"   left out, with the reason: {', '.join(' '.join(x.split('|')) for x in psql('select count(*), excluded_reason from matches where excluded_reason is not null group by 2 order by 1 desc').splitlines())}"
    )

    print("2. values read back")
    for name, rows in lists.items():
        s.table(
            "s_" + name,
            ", ".join(f"{k} varchar" for k in rows[0]) if rows else "id varchar",
            [
                tuple(
                    None
                    if v is None
                    else str(v)[0].lower()
                    if isinstance(v, bool)
                    else f"{v:%Y-%m-%d %H:%M:%S}+00"
                    if isinstance(v, datetime)
                    else str(v)
                    for v in r.values()
                )
                for r in rows
            ],
        )
        tables[name] = list(rows[0]) if rows else ["id"]
    copies = [
        f"\\copy (select {', '.join(cols)} from {name}) to '{tmp}/{name}.csv' csv"
        for name, cols in tables.items()
    ]
    psql("set timezone = 'UTC';\n" + "\n".join(copies) + "\n")
    for name in tables:
        t = "s_" + name.replace(".", "_")
        kinds = {
            c[0]: c[1]
            for c in q(
                f"select column_name, data_type from information_schema.columns where table_name = '{t}' order by ordinal_position"
            )
        }
        s.db.execute(
            f"create or replace temp table back as select * from read_csv('{tmp}/{name}.csv', header = false, all_varchar = true, {CSV}, columns = {{{', '.join(f"'{k}': 'VARCHAR'" for k in kinds)}}})"
        )
        # the same value can be written in two ways: compare it as its own type, lists without quotes and without ".0"
        same = lambda c, kind: (
            f"regexp_replace(replace({c}, '\"', ''), '\\.0([,}}])', '\\1', 'g')"
            if kind == "VARCHAR"
            else f"{c}::float"
            if kind in ("FLOAT", "DOUBLE")
            else f"{c}::{kind}"
        )
        jsons = [
            c
            for c in kinds
            if (name, c)
            in {
                ("raw.team_games", "stats"),
                ("raw.player_games", "stats"),
            }
        ]
        plain = ", ".join(f"{same(c, k)} as {c}" for c, k in kinds.items() if c not in jsons)
        key = list(kinds)[:3]
        a, b = q(f"select count(*) from {t}")[0][0], q("select count(*) from back")[0][0]
        if name in lists:  # lists also keep teams and players of matches that are gone
            s.db.execute(f"delete from back where id not in (select id from {t})")
            b = q("select count(*) from back")[0][0]
        lost = q(f"select {plain} from {t} except all select {plain} from back limit 1")
        differ = q(
            f"select count(*) from ((select {plain} from {t} except all select {plain} from back) union all (select {plain} from back except all select {plain} from {t}))"
        )[0][0]
        for c in jsons:
            order = "game_id, " + ", ".join(
                k for k in kinds if k in ("round_number", "player_id", "team_id")
            )
            pairs = zip(
                *(
                    q(
                        f"select {c} from (select {', '.join(f'{k}::int as {k}' for k in kinds if k in ('game_id', 'round_number', 'player_id', 'team_id'))}, {c} from {x} where {c} is not null) order by {order}"
                    )
                    for x in (t, "back")
                ),
                strict=True,
            )
            differ += sum(json.loads(x) != json.loads(y) for (x,), (y,) in pairs)
        wrong += differ + abs(a - b)
        print(
            f"   {name:24} {b:9,} rows, {len(kinds):2} columns"
            + (
                f"   {differ} DIFFERENT, {a} expected, like {lost}"
                if differ or a != b
                else "   all the same"
            )
        )

    print("3. columns that say nothing")
    for name in tables:
        t = "s_" + name.replace(".", "_")
        cols = [c[0] for c in s.db.execute(f"select * from {t} limit 0").description]
        got = q(
            f"select count(*), {', '.join(f'count({c}), approx_count_distinct({c})' for c in cols)} from {t}"
        )[0]
        for i, c in enumerate(cols):
            if got[0] and (got[1 + 2 * i] == 0 or got[2 + 2 * i] <= 1):
                print(
                    f"   {name}.{c}: {'always empty' if got[1 + 2 * i] == 0 else 'always the same or empty'}"
                )
print("everything read back is right" if not wrong else f"{wrong} WRONG")
sys.exit(bool(wrong))
