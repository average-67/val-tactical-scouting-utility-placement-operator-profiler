"""Rehearses one night, without the internet and without a key:   python test_grid_open_access_data_loading.py

In a copy of the database matches are taken away: the newest ones, one that waits for its result, and a team no hackathon
team had met before, with all its matches. A stand-in for GRID, made from our own copy of GRID's data, then answers the
nightly loading. At the end every table must be the same as before.
"""

import json, os, re, shutil, subprocess, sys, time
from compression import zstd
from datetime import datetime, timedelta
from pathlib import Path

import config

real, db = config.OPEN_ACCESS / config.TITLE, config.DATABASE
tmp, name = config.WORK / "tmp/only_new", f"{db}-only-new"
shutil.rmtree(tmp, ignore_errors=True)
as_usual = dict(os.environ)
os.environ |= {"DATABASE_FILES": str(tmp), "GRID_OA_DIR": str(tmp / "grid"), "DATABASE_URL": name}
for part in (
    "FILES",
    "WORK",
    "BUILD",
    "OPEN_ACCESS",
    "DATABASE",
):  # what config says inside the nightly loading
    delattr(config, part)
import importlib  # noqa: E402

importlib.reload(config)
import sync as job  # noqa: E402
import pg  # noqa: E402
from pg import psql  # noqa: E402
from val_scout.openaccess import client  # noqa: E402

admin = lambda sql: subprocess.run(
    ["psql", "-qXd", "postgres", "-c", sql], check=True, stderr=subprocess.DEVNULL
)


def read(path: Path) -> dict:
    with zstd.open(path, "rt", encoding="utf-8") as f:
        return json.load(f)


CATALOG = read(real / "catalog.json.zst")["series"]
NOW = datetime.fromisoformat(json.loads((real / "sync.json").read_text())["listed_at"])


class Grid(client.Client):
    """Answers like GRID: filters by team and time, gives pages."""

    lists, asked = 0, []

    def schema(self, url):
        return read(
            real / "schema" / ("central.json.zst" if url == client.CENTRAL else "state.json.zst")
        )

    def ask(self, url, text):
        if url == client.STATE:
            sid = text.split('"')[1]
            if "{ version }" not in text:
                self.asked.append(sid)
            found = real / "state" / f"{sid}.json.zst"
            return (
                {k: v for k, v in read(found).items() if k != "fetched_at"}
                if found.exists()
                else {"data": {"seriesState": None}}
            )
        if text.startswith("query { titles"):
            return {"data": {"titles": [{"id": "0", "nameShortened": config.TITLE}]}}
        self.lists += 1
        if one := re.search(r'series\(id: "(\w+)"', text):
            return {"data": {"series": CATALOG.get(one[1])}}
        teams = set(json.loads(re.search(r"teamIds: {in: (\[.*?\])}", text)[1]))
        field, since = re.search(r'(updatedAt|startTimeScheduled): {gte: "(.*?)"}', text).groups()
        after = int(m[1]) if (m := re.search(r'after: "(\d+)"', text)) else 0
        first = int(re.search(r"first: (\d+)", text)[1])
        at = datetime.fromisoformat(since)
        rows = [
            n
            for n in CATALOG.values()
            if n.get(field)
            and datetime.fromisoformat(n[field]) >= at
            and teams & {t["baseInfo"]["id"] for t in n["teams"]}
        ]
        rows.sort(key=lambda n: (n["startTimeScheduled"], n["id"]))
        page = rows[after : after + first]
        return {
            "data": {
                "allSeries": {
                    "totalCount": len(rows),
                    "pageInfo": {
                        "hasNextPage": after + first < len(rows),
                        "endCursor": str(after + len(page)),
                    },
                    "edges": [{"node": n} for n in page],
                }
            }
        }


def content() -> dict[str, str]:
    tables = psql(
        "select schemaname || '.' || tablename from pg_tables where schemaname in ('public', 'events', 'raw') order by 1"
    ).split()
    out = {
        t: psql(f"select count(*), sum(hashtextextended(x::text, 0)::numeric) from {t} x")
        for t in tables
    }
    return out | {
        "hashes": psql(
            "select count(*), sum(hashtextextended(match_id || content_hash, 0)::numeric) from data_loading.match_hashes"
        )
    }


def run() -> None:
    admin(f'drop database if exists "{name}"')
    admin(f'create database "{name}"')
    subprocess.run(
        f"set -o pipefail; pg_dump {db} | psql -qXd {name} -v ON_ERROR_STOP=1",
        shell=True,
        executable="/bin/bash",
        check=True,
        stdout=subprocess.DEVNULL,
    )
    # real nights loaded newer matches than our copy of GRID has: go back to what the copy says
    subprocess.run(
        [sys.executable, config.HOME / "sync.py", "--accept", "test"],
        env=as_usual | {"DATABASE_URL": name},
        check=True,
        stdout=subprocess.DEVNULL,
    )
    before = content()
    grid_id = lambda i: psql(
        f"select grid_id from data_loading.grid_ids where kind = 'match' and id = {i}"
    ).strip()
    newest = psql(
        "select m.id from matches m where status = 'played' and not exists (select from games g where g.match_id = m.id and source = 'hackathon') order by started_at desc limit 5"
    ).split()

    # a team that hackathon teams met for the first time not long ago, and that played others too
    psql("""create table met as select h.id as match_id, h.started_at, t.id as team_id from matches h join teams t on t.id in (h.team_1_id, h.team_2_id) and not t.is_tracked
        where status = 'played' and (select bool_or(is_tracked) from teams o where o.id in (h.team_1_id, h.team_2_id));""")
    stranger, met = (
        psql(f"""select team_id, min(started_at) from met where started_at >= '{config.SINCE}' and team_id not in (select team_id from met where started_at < '{config.SINCE}')
        group by 1 having (select count(*) from matches m where status = 'played' and team_id in (team_1_id, team_2_id) and not exists (select from met x where x.match_id = m.id)
          and not exists (select from met x where x.team_id <> met.team_id and x.team_id in (team_1_id, team_2_id))) > 0 order by 2 desc limit 1""")
        .strip()
        .split("|")
    )
    psql(f"""delete from matches m where {stranger} in (team_1_id, team_2_id) and (exists (select from met x where x.match_id = m.id)
        or not exists (select from met x where x.team_id <> {stranger} and x.team_id in (team_1_id, team_2_id)));
        delete from matches where id in ({",".join(newest)}); drop table met;""")
    last = min(datetime.fromisoformat(CATALOG[grid_id(i)]["updatedAt"]) for i in newest)
    last = min(last, datetime.fromisoformat(met))
    # an older match that waits for its result
    waits = psql(
        f"select id from matches m where status = 'played' and started_at < '{last - timedelta(days=5)}' and not exists (select from games g where g.match_id = m.id and source = 'hackathon') order by started_at desc limit 1"
    ).strip()
    psql(
        f"delete from games where match_id = {waits}; delete from data_loading.match_hashes where match_id = {waits};"
        + (
            "delete from veto_steps where match_id = %s;" % waits
            if "veto_steps" in "".join(before)
            else ""
        )
        + f"update matches set status = 'planned', team_1_score = null, team_2_score = null, excluded_reason = null where id = {waits}"
    )
    unused = psql(
        f"delete from teams t where id = {stranger} and not exists (select from matches where t.id in (team_1_id, team_2_id)) returning id"
    ).strip()
    gone = int(before["public.matches"].split("|")[0]) - int(psql("select count(*) from matches"))
    psql(f"update data_loading.load_logs set grid_checked_at = '{last}'")
    assert content() != before
    print(
        f"ok  taken away: {gone} matches, one result{', one team' if unused else ''}; the last good run was on {last:%Y-%m-%d}"
    )

    grid, t0 = Grid("no key"), time.time()
    r = job.sync(before=lambda: job.load_new(grid, NOW), kind="only_new")
    wanted = {grid_id(i) for i in newest}
    print(
        f"ok  {len(set(grid.asked))} matches downloaded of {len(CATALOG)}, {grid.lists} questions about the list, {time.time() - t0:.0f} s"
    )
    print(
        "ok ",
        {k: r[k] for k in ("added", "changed", "removed", "unchanged")},
        "|",
        psql("select message from data_loading.load_logs order by id desc limit 1").strip(),
    )
    assert wanted <= set(grid.asked) and (r["added"], r["changed"], r["removed"]) == (gone, 1, 0), r
    after = content()
    wrong = [t for t in before if before[t] != after[t]]
    assert not wrong, wrong
    print(f"ok  all {len(before) - 1} tables are the same as before")

    checked = psql("select max(grid_checked_at) from data_loading.load_logs")
    grid.asked.clear()
    shutil.rmtree(tmp / "grid")
    r = job.sync(before=lambda: job.load_new(grid, NOW + timedelta(hours=1)), kind="only_new")
    assert (r["added"], r["changed"], r["removed"]) == (0, 0, 0) and content() == after, r
    print(f"ok  the next night: {len(set(grid.asked))} matches looked at, nothing written")

    # GRID lists matches that are here already, but does not give them: they stay as they are
    class Silent(Grid):
        def ask(self, url, text):
            if url == client.STATE and "{ version }" not in text:
                raise client.OpenAccessError("no answer")
            return super().ask(url, text)

    checked = psql(
        "select max(grid_checked_at) from data_loading.load_logs where status = 'completed'"
    )
    shutil.rmtree(tmp / "grid")
    job.sync(
        before=lambda: job.load_new(Silent("no key"), NOW + timedelta(hours=1)), kind="only_new"
    )
    row = psql(
        "select message, grid_checked_at from data_loading.load_logs order by id desc limit 1"
    ).strip()
    assert "could not be read" in row and row.endswith(checked.strip()) and content() == after, row
    print("ok  matches that cannot be downloaded stay as they are, and the next night asks again")

    # GRID does not answer: nothing is saved, and the next run starts at the same moment
    def broken(*_):
        raise client.OpenAccessError("no answer")

    checked = psql(
        "select max(grid_checked_at) from data_loading.load_logs where status = 'completed'"
    )
    Grid.ask, ask = broken, Grid.ask
    shutil.rmtree(tmp / "grid")
    try:
        job.sync(before=lambda: job.load_new(grid, NOW + timedelta(hours=2)), kind="only_new")
        raise SystemExit("this should have failed")
    except client.OpenAccessError:
        pass
    Grid.ask = ask
    assert (
        psql("select status, message from data_loading.load_logs order by id desc limit 1").strip()
        == "failed|no answer"
    )
    assert (
        checked
        == psql(
            "select max(grid_checked_at) from data_loading.load_logs where status = 'completed'"
        )
        and content() == after
    )
    print(
        "ok  GRID does not answer: nothing saved, the log says it, the next night starts at the same moment"
    )


try:
    run()
finally:
    admin(f'drop database if exists "{name}"')
    shutil.rmtree(tmp, ignore_errors=True)
