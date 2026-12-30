"""The test page of the database, only on this computer:  ./start.sh   ->  http://localhost:8301"""

import json

import uvicorn
from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from fastapi.responses import FileResponse

from config import DATABASE, HOME, WORK
from metrics import FACTS, question, registry
from questions import ask, columns, named

web = FastAPI()
web.add_middleware(TrustedHostMiddleware, allowed_hosts=["localhost", "127.0.0.1"])


@web.get("/")
def page() -> FileResponse:
    return FileResponse(HOME / "page.html")


@web.get("/api/start")
def start() -> dict:
    cols, speed = columns(), WORK / "speed.json"
    return {
        "name": DATABASE.rsplit("/", 1)[-1],
        "teams": [
            r["team"]
            for r in ask(
                "select team from team_game_facts group by 1 having count(*) >= 5 order by (team = 'Cloud9') desc, 1",
                {},
            )[0]
        ],
        "years": [
            r["year"] for r in ask("select distinct year from tournaments order by 1 desc", {})[0]
        ],
        "metrics": registry(),
        "split": sorted(
            cols[FACTS["player"]]
            | cols[FACTS["team"]]
            | {"side", "buy_type", "round_number", "minute"} & set().union(*cols.values())
        ),
        "speed": json.loads(speed.read_text()) if speed.exists() else None,
    }


@web.get("/api/questions")
def questions() -> list[str]:
    return list(named())


@web.get("/api/question")
def one_question(name: str, team: str, year: int = 0) -> dict:
    sql = named().get(name)
    if not sql:
        raise HTTPException(404, "no such question")
    rows, ms = ask(sql, {"team": team, "year": year})
    return {
        "ms": round(ms, 1),
        "count": len(rows),
        "rows": rows[:50],
        "sql": sql.replace("%%", "%"),
    }


# /api/metrics?metric=win_rate&metric=pistols_won&by=opponent&team=Cloud9&year=2026&last=20
@web.get("/api/metrics")
def metric(request: Request, metric: list[str] = Query(), by: list[str] = Query([])) -> dict:
    where = {}
    for k in request.query_params:
        if k not in ("metric", "by"):
            v = request.query_params.getlist(k)
            where[k] = v if len(v) > 1 else v[0]
    try:
        sql, values = question(metric, by, where, columns())
        rows, ms = ask(sql, values)
    except ValueError as e:
        raise HTTPException(400, str(e)) from None
    except Exception as e:  # a value of the wrong kind, e.g. year=abc
        raise HTTPException(400, str(e).splitlines()[0]) from None
    return {
        "ms": round(ms, 1),
        "count": len(rows),
        "rows": rows[:200],
        "sql": sql,
        "values": values,
    }


@web.get("/api/tables")
def tables() -> list[dict]:
    return ask(
        """with fk as (select conrelid, unnest(conkey) k, confrelid, array_length(conkey, 1) n from pg_constraint where contype = 'f'),
        pk as (select conrelid, conkey from pg_constraint where contype = 'p')
        select n.nspname as schema, c.relname as name, c.relkind = 'v' as is_view, obj_description(c.oid) note, c.reltuples::bigint as rows, pg_total_relation_size(c.oid) bytes,
          json_agg(json_build_object('name', a.attname, 'type', format_type(a.atttypid, a.atttypmod), 'needed', a.attnotnull, 'note', col_description(c.oid, a.attnum),
            'key', a.attnum = any(pk.conkey), 'to', (select f.confrelid::regclass::text from fk f where f.conrelid = c.oid and f.k = a.attnum order by f.n, f.confrelid limit 1)) order by a.attnum) as columns,
          (select coalesce(json_agg(json_build_object('on', regexp_replace(pg_get_indexdef(i.indexrelid), '^.*USING btree ', ''), 'kind', case when i.indisprimary then 'key' when i.indisunique then 'unique' else 'fast' end,
            'bytes', pg_relation_size(i.indexrelid)) order by i.indisprimary desc, i.indisunique desc, i.indexrelid), '[]') from pg_index i where i.indrelid = c.oid) as indexes
        from pg_class c join pg_namespace n on n.oid = c.relnamespace join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped left join pk on pk.conrelid = c.oid
        where n.nspname in ('public', 'events', 'raw', 'data_loading') and c.relkind in ('r', 'v') group by c.oid, n.nspname, pk.conkey order by c.oid""",
        {},
    )[0]


@web.get("/api/updates")
def updates() -> list[dict]:
    return ask(
        "select id, kind, status, started_at, grid_checked_at, round(duration_seconds::numeric, 1)::float8 duration_seconds, matches_added, matches_changed, matches_removed, matches_unchanged, message from data_loading.load_logs order by id desc limit 50",
        {},
    )[0]


if __name__ == "__main__":
    uvicorn.run(web, host="127.0.0.1", port=8301, log_level="warning")
