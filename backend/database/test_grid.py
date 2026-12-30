"""Rehearses one night with new matches, without the internet and without keys:   python test_grid.py

The last matches of our own Open Access copy are taken away: from the files, from what was read, and from a copy of the database.
Then a stand-in for GRID offers them again, and the normal programs run: download, read, update. At the end every table
must be the same as before. Matches of teams that no hackathon team met are offered too, and must not be downloaded.
"""

import json, os, shutil, subprocess, sys, time
from compression import zstd
from datetime import datetime, timedelta
from pathlib import Path

import config

NEW, OTHER = 5, 5
real, tmp, db = config.OPEN_ACCESS / config.TITLE, config.WORK / "tmp/grid", config.DATABASE
name = f"{db}-grid"
admin = lambda sql: subprocess.run(
    ["psql", "-qXd", "postgres", "-c", sql], check=True, stderr=subprocess.DEVNULL
)
ask = lambda db, sql: subprocess.run(
    ["psql", "-qAtXd", db, "-c", sql], check=True, capture_output=True, text=True
).stdout.strip()
env = os.environ | {
    "DATABASE_FILES": str(tmp),
    "GRID_OA_DIR": str(tmp / "oa"),
    "DATABASE_URL": name,
}


def read(path: Path) -> dict:
    with zstd.open(path, "rt", encoding="utf-8") as f:
        return json.load(f)


def content(db: str) -> dict[str, str]:
    tables = ask(
        db,
        "select schemaname || '.' || tablename from pg_tables where schemaname in ('public', 'events', 'raw') order by 1",
    ).split()
    return {
        t: ask(db, f"select count(*), sum(hashtextextended(x::text, 0)::numeric) from {t} x")
        for t in tables
    }


def run() -> None:
    import duckdb

    shutil.rmtree(tmp, ignore_errors=True)
    same_disk = dict(copy_function=os.link)
    (tmp / "work").mkdir(parents=True)
    shutil.copytree(real, tmp / "oa" / config.TITLE, **same_disk)
    (
        tmp / "oa" / config.TITLE / "sync.json"
    ).unlink()  # this one is written in place: a link would change the real file
    shutil.copy(real / "sync.json", tmp / "oa" / config.TITLE)
    shutil.copytree(config.BUILD.parent, tmp / "build", copy_function=shutil.copy)
    for f in ("finals.duckdb", "feed.duckdb"):
        shutil.copy(config.WORK / f, tmp / "work")
    admin(f'drop database if exists "{name}"')
    admin(f'create database "{name}"')
    # a dump, not a "template": that needs a database nobody uses, and the page may be open
    subprocess.run(
        f"set -o pipefail; pg_dump {db} | psql -qXd {name} -v ON_ERROR_STOP=1",
        shell=True,
        executable="/bin/bash",
        check=True,
        stdout=subprocess.DEVNULL,
    )

    # take the newest matches away
    last = ask(
        db,
        f"select m.id from matches m where status = 'played' and not exists (select 1 from games g where g.match_id = m.id and g.source = 'hackathon') order by started_at desc limit {NEW}",
    ).split()
    new = [
        s
        for s in ask(
            db,
            f"select grid_id from data_loading.grid_ids where kind = 'match' and id in ({','.join(last)})",
        ).split()
    ]
    assert len(new) == NEW
    from val_scout.openaccess import client, sync

    store = sync.Store(
        tmp / "oa" / config.TITLE,
        config.TITLE,
        sync.starter_teams(config.STARTER, config.TITLE),
        datetime.fromisoformat(config.SINCE + "T00:00:00+00:00"),
    )
    catalog = store.catalog()
    teams = sync._wanted(catalog, store)
    stored = store.stored()
    meta = store.meta()
    now = datetime.fromisoformat(meta["listed_at"])
    others = [
        s
        for s in sorted(catalog, key=lambda s: catalog[s]["startTimeScheduled"], reverse=True)
        if s in stored and not sync._of(catalog[s], teams)
    ][:OTHER]
    gone = {s: catalog.pop(s) for s in (*new, *others)}
    store.save_catalog(catalog)
    store.save_meta(meta | {"listed_at": (now - timedelta(days=30)).isoformat()})
    for s in gone:
        (store.root / "state" / f"{s}.json.zst").unlink()
    finals = duckdb.connect(tmp / "work/finals.duckdb")
    finals.execute(f"delete from files where sid in ({','.join(repr(s) for s in new)})")
    finals.close()
    before = content(db)
    ask(
        name,
        f"delete from matches where id in ({','.join(last)}); update data_loading.load_logs set grid_checked_at = '{now - timedelta(days=30)}'",
    )
    assert content(name) != before

    class Grid(client.Client):
        asked: list[str] = []

        def schema(self, url):
            return read(
                real
                / "schema"
                / ("central.json.zst" if url == client.CENTRAL else "state.json.zst")
            )

        def ask(self, url, text):
            if "titles" in text and "allSeries" not in text:
                return {"data": {"titles": [{"id": "0", "nameShortened": config.TITLE}]}}
            if url == client.CENTRAL:
                return {
                    "data": {
                        "allSeries": {
                            "totalCount": len(gone),
                            "pageInfo": {"hasNextPage": False, "endCursor": None},
                            "edges": [{"node": n} for n in gone.values()],
                        }
                    }
                }
            sid = text.split('"')[1]
            if "{ version }" not in text:
                self.asked.append(sid)
            return {
                k: v
                for k, v in read(real / "state" / f"{sid}.json.zst").items()
                if k != "fetched_at"
            }

    grid = Grid("no key")
    print("ok  download:", dict(sync.sync(grid, store, now=now)))
    assert set(new) <= set(grid.asked) and not set(others) & set(grid.asked), (
        "a match of teams we do not want was downloaded"
    )
    print(
        f"ok  only matches of the {len(teams)} hackathon teams and opponents were asked for: {len(set(grid.asked))}, the {OTHER} others were not"
    )

    t0 = time.time()
    r = subprocess.run(
        [sys.executable, "sync.py", "--files"],
        cwd=config.HOME,
        env=env,
        capture_output=True,
        text=True,
    )
    assert r.returncode == 0, r.stderr[-1500:]
    line = r.stdout.strip().splitlines()[-1]
    assert f"{NEW} new, 0 changed, 0 removed" in line, r.stdout
    print(f"ok  {line} (everything {time.time() - t0:.0f} s)")
    after = content(name)
    wrong = [t for t in before if before[t] != after[t]]
    assert not wrong, wrong
    print(f"ok  all {len(before)} tables are the same as with the matches from the beginning")
    r = subprocess.run(
        [sys.executable, "sync.py"], cwd=config.HOME, env=env, capture_output=True, text=True
    )
    assert "0 new, 0 changed, 0 removed" in r.stdout, r.stdout + r.stderr
    print("ok  a second run writes nothing")


try:
    run()
finally:
    admin(f'drop database if exists "{name}"')
    shutil.rmtree(tmp, ignore_errors=True)
