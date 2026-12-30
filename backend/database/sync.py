"""Brings PostgreSQL up to date with the match files. Safe to run at any time, as often as you like.

    python sync.py             compare, then write only what is new or different
    python sync.py --plan              only say what would change
    python sync.py --files             first read new match files (minutes)
    python sync.py --grid              first ask GRID Open Access for new matches (needs the key), then --files
    python sync.py --accept "reason"   allow an unusually large change

One match is the unit: a new match is added, a match with any different number is replaced whole,
all others are not touched. Everything happens in one step: if a check fails, nothing is saved.
Every run is one row in data_loading.load_logs: completed, failed or refused.
"""

import argparse, fcntl, hashlib, json, os, shutil, subprocess, sys, tempfile, time
from datetime import datetime

import grid_open_access_data_loading, reader, rows
from config import BUILD, HOME, OPEN_ACCESS, REPO, SINCE, STARTER, TITLE, WORK
from pg import migrate, migration_files, only_one, psql
from stage import Stage

MOST_CHANGED, MOST_REMOVED, FEW, MOST_REPLACED = (
    0.10,
    0.01,
    10,
    0.3,
)  # above this share (and more than FEW) a person must say yes


def staged(s: Stage) -> tuple[dict, dict[str, list[str]]]:
    """Makes every row as it should be, and one hash per match."""
    lists, tables = rows.build(s)
    cols = {}
    for name, select in tables.items():
        t = "s_" + name.replace(".", "_")
        s.db.execute(f"create temp table {t} as {select}")
        cols[name] = [c[0] for c in s.db.execute(f"select * from {t} limit 0").description]
    parts = []
    for name in tables:
        t = "s_" + name.replace(".", "_")
        # the whole row, so its name must not be the name of a column (many tables have a column x)
        assert "whole_row" not in cols[name]
        match = {"matches": "whole_row.id", "games": "whole_row.match_id"}.get(name) or (
            "whole_row.match_id" if "match_id" in cols[name] else "gm.match_id"
        )
        join = "" if match != "gm.match_id" else "join s_games gm on gm.id = whole_row.game_id"
        parts.append(
            f"select {match} as id, bit_xor(md5_number('{name}' || whole_row::varchar)) h, count(*) n from {t} whole_row {join} group by 1"
        )
    s.db.execute(
        f"create temp table prints as select id, md5(string_agg(h::varchar || ':' || n, ',' order by h)) as content_hash from ({' union all '.join(parts)}) group by 1"
    )
    return lists, cols


def code_version() -> str:
    files = [
        HOME / "rows.py",
        HOME / "stage.py",
        HOME / "finals.py",
        HOME / "feed.py",
        *migration_files(),
    ]
    return hashlib.md5(b"".join(f.read_bytes() for f in files)).hexdigest()


def text(value: str) -> str:
    return "'" + value.replace("'", "''") + "'"


def start_log(kind: str) -> int:
    """One row in load_logs for this run. A row still "running" belongs to a run that was killed: only one runs at a time."""
    return int(
        psql(f"""update data_loading.load_logs set status = 'failed', finished_at = now(), message = 'stopped half way, nothing was saved' where status = 'running';
        insert into data_loading.load_logs (kind, code_version) values ('{kind}', '{code_version()}') returning id;""")
    )


def sync(
    plan: bool = False,
    accept: str = "",
    only: str = "true",
    before=lambda: None,
    kind: str = "full",
) -> dict:
    """`before`: reading new files; an error in it is written to the log too. The nightly loading gives what `Stage` calls `only_new`."""
    with only_one():
        migrate()
        log = None if plan else start_log(kind)
        try:
            return load(log, accept, only, before())
        except BaseException as e:
            if log:
                status = "refused" if isinstance(e, Refused) else "failed"
                psql(
                    f"update data_loading.load_logs set status = '{status}', finished_at = clock_timestamp(), message = {text((str(e) or type(e).__name__)[:1000])} where id = {log} and status = 'running';"
                )
            raise


class Refused(SystemExit):
    """Too much would change: a person must say yes."""


def load(log: int | None, accept: str, only: str, only_new: dict | None) -> dict:
    t0 = time.time()
    if only_new and not only_new["matches"]:
        psql(
            f"update data_loading.load_logs set status = 'completed', finished_at = clock_timestamp(), grid_checked_at = '{only_new['checked']}', message = {text(only_new['said'])}, matches_added = 0, matches_changed = 0, matches_removed = 0, matches_unchanged = 0 where id = {log};"
        )
        return dict.fromkeys(("added", "changed", "removed", "unchanged"), 0) | {"total": 0}
    have = [
        x.split("|")
        for x in psql(
            "select m.id, h.content_hash, m.status = 'played' from matches m left join data_loading.match_hashes h on h.match_id = m.id"
        ).splitlines()
    ]
    old_version = psql(
        "select code_version from data_loading.load_logs where status = 'completed' and kind = 'full' order by id desc limit 1"
    ).strip()
    newest = psql(
        "select max(grid_checked_at) from data_loading.load_logs where status = 'completed'"
    ).strip()
    s = Stage(only, only_new)
    if have and not s.q("select count(*) from ids.ids where kind = 'match'")[0][0]:
        sys.exit(
            "The database has matches, but data_loading.grid_ids is empty. Nothing was changed."
        )
    lists, cols = staged(s)
    if only_new and only_new["said"]:
        s.said.insert(0, only_new["said"])
    s.table(
        "have",
        "id int, content_hash varchar, played boolean",
        [(int(i), h, p == "t") for i, h, p in have],
    )
    s.db.execute(
        """create temp table change as select coalesce(p.id, h.id) as id,
        case when h.id is null then 'added' when p.id is null then 'removed' when h.content_hash is distinct from p.content_hash then 'changed' else 'unchanged' end as change
        from prints p full join have h using (id)"""
        + (" where p.id is not null" if only_new else "")  # the others were not looked at
    )
    count = dict.fromkeys(("added", "changed", "removed", "unchanged"), 0) | dict(
        s.q("select change, count(*) from change group by 1")
    )
    new_rules = old_version != code_version()
    problems = []
    # only played matches: the plan may change as it likes
    played, gone, other = (
        s.q("""select count(*), count(*) filter (where m.status is distinct from 'played'), count(*) filter (where m.status = 'played' and change = 'changed')
        from have h join change c using (id) left join s_matches m using (id) where h.played""")[0]
    )
    if gone > max(FEW, played * MOST_REMOVED):
        problems.append(f"{gone} of {played} matches would be removed")
    if other > max(FEW, played * MOST_CHANGED) and not new_rules:
        problems.append(f"{other} of {played} matches changed, although the rules did not")
    checked = json.loads((OPEN_ACCESS / TITLE / "sync.json").read_text())["listed_at"]
    if newest and datetime.fromisoformat(checked) < datetime.fromisoformat(newest):
        problems.append("the database is newer than the files here (run ./update.sh grid first)")
    if log is None:
        return count | {"problems": problems}
    if problems and not accept:
        raise Refused(
            "Nothing was changed: "
            + " and ".join(problems)
            + '. If this is right, run again with --accept "reason".'
        )

    writes = count["added"] + count["changed"] + count["removed"]
    with tempfile.TemporaryDirectory(dir=WORK) as tmp:
        sql = [
            "set client_min_messages = warning; begin; select pg_advisory_xact_lock(67) \\g /dev/null"
        ]
        for name, new_rows in lists.items():  # add new rows, change only the ones that differ
            if only_new:  # this list has only what the new matches use: the others stay as they are
                new_rows = lists[name] = not_here(name, new_rows)
            if not new_rows:
                continue
            keys = list(new_rows[0])
            s.table(
                "r",
                ", ".join(f"{k} varchar" for k in keys),
                [tuple(None if v is None else str(v) for v in r.values()) for r in new_rows],
            )
            s.db.execute(f"copy r to '{tmp}/{name}.csv' (header false)")
            mine, new = ", ".join(f"t.{k}" for k in keys), ", ".join(f"excluded.{k}" for k in keys)
            sql += [
                f"create temp table new_{name} (like {name}) on commit drop;",
                f"\\copy new_{name} ({', '.join(keys)}) from '{tmp}/{name}.csv' csv",
                f"insert into {name} as t ({', '.join(keys)}) select {', '.join(keys)} from new_{name} on conflict (id) do update set ({', '.join(keys)}) = row({new}) where ({mine}) is distinct from ({new});",
            ]
        if writes:
            s.db.execute(
                f"copy (select {log}, id, change from change where change <> 'unchanged') to '{tmp}/changes.csv' (header false)"
            )
            sql.append(f"\\copy data_loading.load_log_matches from '{tmp}/changes.csv' csv")
            # many changes: write everything new, which is faster and leaves no holes on the disk
            whole = not only_new and count["changed"] + count["removed"] > MOST_REPLACED * len(have)
            if count["changed"] + count["removed"]:
                sql.append(
                    "truncate matches cascade;"
                    if whole
                    else f"delete from matches where id in (select match_id from data_loading.load_log_matches where load_log_id = {log} and change <> 'added');"
                )
            wanted = f"c.change in ('added', 'changed'{', ' + repr('unchanged') if whole else ''})"
            for name, keys in cols.items():
                t = "s_" + name.replace(".", "_")
                match = {"matches": "x.id", "games": "x.match_id"}.get(name) or (
                    "x.match_id" if "match_id" in keys else "gm.match_id"
                )
                join = "join s_games gm on gm.id = x.game_id" if match == "gm.match_id" else ""
                order = f"order by {', '.join('x.' + k for k in keys[:3])}"  # rows of one game lie together on disk
                s.db.execute(
                    f"copy (select x.* from {t} x {join} join change c on c.id = {match} and {wanted} {order}) to '{tmp}/{t}.csv' (header false)"
                )
                sql.append(f"\\copy {name} ({', '.join(keys)}) from '{tmp}/{t}.csv' csv")
            s.db.execute(
                f"copy (select p.id, p.content_hash, {log} from prints p join change c using (id) where {wanted} order by 1) to '{tmp}/hashes.csv' (header false)"
            )
            sql.append(f"\\copy data_loading.match_hashes from '{tmp}/hashes.csv' csv")
        s.db.execute(
            f"copy (select * from ids.ids except select * from saved_ids) to '{tmp}/ids.csv' (header false)"
        )
        sql += [
            "create temp table new_ids (like data_loading.grid_ids) on commit drop;",
            f"\\copy new_ids from '{tmp}/ids.csv' csv",
            "insert into data_loading.grid_ids select * from new_ids on conflict (kind, grid_id) do update set id = excluded.id;",
        ]
        # a list row nothing uses any more goes, like a player whose two GRID IDs turned out to be one person
        sql += [
            f"delete from {name} t where not exists (select from new_{name} n where n.id = t.id);"
            for name, found in reversed(lists.items())
            if found and not only_new
        ]
        checks = (HOME / "checks.sql").read_text().rstrip().rstrip(";")
        sql += [
            "analyze;",
            f"create temp table check_result on commit drop as {checks};",
            "do $$ declare bad text; begin select string_agg(test || ': ' || wrong, '; ') into bad from check_result where wrong > 0; if bad is not null then raise exception 'a check failed: %', bad; end if; end $$;",
        ]
        said = [accept] if accept else ["new rules"] if have and new_rules and not only_new else []
        message = text("; ".join(said + s.said)[:1000]) if said + s.said else "null"
        # the last step of the same transaction: "completed" and the data are saved together, or neither
        sql.append(f"""do $$ begin update data_loading.load_logs set status = 'completed', finished_at = clock_timestamp(), message = {message}, grid_checked_at = '{only_new["checked"] if only_new else checked}',
            matches_added = {count["added"]}, matches_changed = {count["changed"]}, matches_removed = {count["removed"]}, matches_unchanged = {count["unchanged"]} where id = {log} and status = 'running';
            if not found then raise exception 'another update started at the same time: run again'; end if; end $$; commit;""")
        try:
            psql("\n".join(sql) + "\n")
        except RuntimeError as e:
            sys.exit(f"Nothing was changed. {e}")
    if writes:
        psql("vacuum analyze;")
    return count | {"total": round(time.time() - t0, 1)}


def not_here(name: str, new_rows: list[dict]) -> list[dict]:
    """The rows of a list the database does not have yet, each with a short name nobody uses."""
    slugs = "slug" in new_rows[0] if new_rows else False
    here = [
        x.split("|")
        for x in psql(f"select id, {'slug' if slugs else 'id'} from {name}").splitlines()
    ]
    known, taken = {int(i) for i, _ in here}, {x for _, x in here}
    out = [dict(r) for r in new_rows if r["id"] not in known]
    for r in out if slugs else []:
        base, n = r["slug"], 1
        while r["slug"] in taken:
            n += 1
            r["slug"] = f"{base}-{n}"
        taken.add(r["slug"])
    return out


def refresh(grid: bool) -> None:
    """Reads new match files with the app's own reader. One heavy run at a time on this computer, with at most 5 GB of memory."""
    cli = REPO / ".venv/bin/val-scout"
    if grid:
        # downloads only matches that are new or have changed; a run that stops goes on where it was
        subprocess.run(
            [
                cli,
                "open-access",
                "--dir",
                OPEN_ACCESS / TITLE,
                "--starter-teams",
                "--opponents-since",
                SINCE,
                "sync",
            ],
            cwd=REPO,
            check=True,
        )
    env = os.environ | {
        "STL_DATA_DIR": str(STARTER),
        "GRID_OA_DIR": str(OPEN_ACCESS),
        "VAL_SCOUT_SOURCES": "grid,open_access",
        "TMPDIR": str(WORK / "tmp"),
    }
    with open("/tmp/claude-1000/heavy-run.lock", "a") as one_at_a_time:
        fcntl.flock(one_at_a_time, fcntl.LOCK_EX)
        subprocess.run(
            [
                "systemd-run",
                "--user",
                "--scope",
                "-q",
                "-p",
                "MemoryMax=5G",
                "-p",
                "MemorySwapMax=8G",
                cli,
                "ingest",
                "--out",
                BUILD,
                "--opponents-since",
                SINCE,
                "--workers",
                "3",
            ],
            cwd=REPO,
            env=env,
            check=True,
        )


def read_files() -> None:
    for step in ("finals.py", "feed.py"):
        subprocess.run([sys.executable, HOME / step], check=True)


def load_new(client=None, now: datetime | None = None) -> dict:
    found = grid_open_access_data_loading.fetch(client, now)
    if found["matches"]:
        reader.read_new()
        read_files()
    return found


if __name__ == "__main__":
    p = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    p.add_argument("--plan", action="store_true")
    p.add_argument("--files", action="store_true")
    p.add_argument("--grid", action="store_true")
    p.add_argument(
        "--only-new", action="store_true", help=argparse.SUPPRESS
    )  # grid_open_access_data_loading.py calls it
    p.add_argument("--accept", default="", metavar="REASON")
    o = p.parse_args()
    files = open(WORK / "lock", "w")  # the files of WORK; pg.only_one guards the database
    try:
        fcntl.flock(files, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        sys.exit("Another update is running. Nothing was changed.")
    for old in WORK.glob("tmp????????"):  # left by a run that was killed
        if time.time() - old.stat().st_mtime > 86400:
            shutil.rmtree(old)

    def read() -> None:
        if o.files or o.grid:
            refresh(o.grid)
        read_files()

    r = (
        sync(before=load_new, kind="only_new")
        if o.only_new
        else sync(o.plan, o.accept, before=read)
    )
    if not o.only_new and not o.plan:
        grid_open_access_data_loading.save_fields(OPEN_ACCESS / TITLE / "schema")
    print(
        f"{r['added']} new, {r['changed']} changed, {r['removed']} removed, {r['unchanged']} the same"
        + (f" (plan only) {r['problems'] or ''}" if o.plan else f", {r['total']} s")
    )
