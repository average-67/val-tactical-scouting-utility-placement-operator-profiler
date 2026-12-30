"""Reads the last state of every match file: kills, deaths, assists, gold, damage, best-of.

    python finals.py

Works for both sources: a starter file ends with the same state that Open Access gives.
Only new or changed files are read. Result: work/finals.duckdb, only on this computer.
"""

import csv, json, subprocess, tempfile, time
from compression import zstd
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import duckdb

from config import BUILD, OPEN_ACCESS, SERIES, STARTER, TITLE, WORK

VERSION = 4  # raise after a change below: every file is read again
TABLES = {  # sid = GRID's match number; `played` = champion or agent
    "player_games": "sid varchar, game varchar, player varchar, played varchar, numbers varchar",
    "team_games": "sid varchar, game varchar, team varchar, numbers varchar",
    "helped": "sid varchar, game varchar, player varchar, helper varchar, assists smallint",
    "player_rounds": "sid varchar, game varchar, round smallint, player varchar, played varchar, numbers varchar",
}
LISTS = {
    "objectives": ("type", "completionCount"),
    "unitKills": ("unitName", "count"),
    "multikills": ("numberOfKills", "count"),
    "weaponKills": ("weaponName", "count"),
}


# every number a state gives, as one flat object; IDs are left out
def numbers(x: dict) -> str:
    out = {k: v for k, v in x.items() if isinstance(v, (bool, int, float)) and v is not None}
    for name, (key, count) in LISTS.items():
        if x.get(name):
            out[name] = (
                x[name] if isinstance(x[name], dict) else {str(i[key]): i[count] for i in x[name]}
            )
    if items := (x.get("inventory") or {}).get("items"):
        out["items"] = [i["name"] for i in items]
    if power := x.get("baronPowerPlays"):
        out["baronPowerPlays"] = [i["value"] for i in power]
    return json.dumps(out, separators=(",", ":"))


def last_state(path: Path) -> dict | None:
    if path.name.endswith(".json.zst"):  # Open Access: the file is the state
        with zstd.open(path, "rt", encoding="utf-8") as f:
            return (json.load(f).get("data") or {}).get("seriesState")
    unzip = subprocess.Popen(["zstd", "-dcq", path], stdout=subprocess.PIPE)
    found = subprocess.Popen(
        ["grep", "-aF", '"seriesState":{'], stdin=unzip.stdout, stdout=subprocess.PIPE
    )
    line = subprocess.run(
        ["tail", "-n", "1"], stdin=found.stdout, capture_output=True, check=True
    ).stdout
    if unzip.wait() != 0:
        raise RuntimeError(f"cannot read {path}")
    return (
        next((e["seriesState"] for e in json.loads(line)["events"] if e.get("seriesState")), None)
        if line
        else None
    )


def rows(job: tuple[str, str]) -> tuple:
    sid, path = job
    state = last_state(Path(path)) or {}
    players, teams, helped, rounds = [], [], [], []
    for g in state.get("games") or []:
        played = {}
        for t in g.get("teams") or []:
            teams.append((sid, g["id"], t["id"], numbers(t)))
            for p in t.get("players") or []:
                played[p["id"]] = (p.get("character") or {}).get("name")
                if played[p["id"]]:
                    players.append((sid, g["id"], p["id"], played[p["id"]], numbers(p)))
                    helped += [
                        (sid, g["id"], p["id"], h["playerId"], h["killAssistsReceived"])
                        for h in p.get("killAssistsReceivedFromPlayer") or []
                        if h["killAssistsReceived"]
                    ]
        for s in g.get("segments") or []:
            if s.get("type") == "round":
                rounds += [
                    (sid, g["id"], s["sequenceNumber"], p["id"], played[p["id"]], numbers(p))
                    for t in s.get("teams") or []
                    for p in t.get("players") or []
                    if played.get(p["id"])
                ]
    return sid, state.get("format"), players, teams, helped, rounds


def read_files(
    name: str,
    version: int,
    tables: dict[str, str],
    work,
    starter_only: bool = False,
    workers: int = 3,
) -> None:
    """Runs `work` on every new or changed match file and keeps its rows in work/<name>.duckdb.
    `work` takes (match, path) and gives (match, one value to keep with the file, the rows of each table)."""
    t0 = time.time()
    db = duckdb.connect(WORK / f"{name}.duckdb")
    db.execute("set memory_limit='1GB'")
    db.execute(
        "create table if not exists files (sid varchar primary key, key varchar, best_of varchar)"
    )
    for n, cols in tables.items():
        db.execute(f"create table if not exists {n} ({cols})")
    db.execute(f"attach '{BUILD}' as b (read_only)")
    played = db.execute(f"select distinct {SERIES}, source from b.games").fetchall()
    known = dict(db.execute("select sid, key from files").fetchall())
    jobs, keys = [], {}
    for sid, source in played:
        if starter_only and source == "open_access":
            continue
        path = (
            OPEN_ACCESS / TITLE / "state" / f"{sid}.json.zst"
            if source == "open_access"
            else STARTER / TITLE / f"events_{sid}_grid.jsonl.zst"
        )
        if not path.exists():
            print("no file for one match")
            continue
        s = path.stat()
        keys[sid] = f"{version}:{s.st_size}:{s.st_mtime_ns}"
        if known.get(sid) != keys[sid]:
            jobs.append((sid, str(path)))
    if not jobs:
        print(f"no new match files ({name})")
        return
    jobs.sort(
        key=lambda j: -Path(j[1]).stat().st_size
    )  # the largest first, so no worker ends alone
    with tempfile.TemporaryDirectory(dir=WORK) as tmp, ProcessPoolExecutor(workers) as pool:
        out = [open(f"{tmp}/{n}.csv", "w", newline="") for n in tables]
        write, done = [csv.writer(f) for f in out], []
        for sid, kept, *found in pool.map(work, jobs, chunksize=4):
            done.append((sid, keys[sid], kept))
            for w, r in zip(write, found):
                w.writerows(r)
        for f in out:
            f.close()
        db.execute("begin; create temp table d (sid varchar, key varchar, best_of varchar)")
        db.executemany("insert into d values (?, ?, ?)", done)
        for n, columns in tables.items():
            db.execute(f"delete from {n} where sid in (select sid from d)")
            if Path(f"{tmp}/{n}.csv").stat().st_size:
                cols = ", ".join("'{}': '{}'".format(*c.split()) for c in columns.split(", "))
                db.execute(
                    f"insert into {n} select * from read_csv('{tmp}/{n}.csv', header = false, columns = {{{cols}}})"
                )
        db.execute("insert or replace into files select * from d; commit")
    print(f"{len(done)} match files read in {time.time() - t0:.0f} s ({name})")


if __name__ == "__main__":
    read_files("finals", VERSION, TABLES, rows)
