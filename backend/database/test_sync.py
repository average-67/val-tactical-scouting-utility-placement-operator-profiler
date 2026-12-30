"""Tests the update on a small throwaway database:  python test_sync.py"""

import os, shutil, signal, subprocess, sys, time

name = os.environ["DATABASE_URL"] = "vantage-db-test"
import rows  # noqa: E402
import sync as sync_module  # noqa: E402
from config import SERIES, SINCE, WORK  # noqa: E402
import pg  # noqa: E402
from pg import psql  # noqa: E402
from sync import sync  # noqa: E402

ids = WORK / f"tmp/{name}.duckdb"
ids.unlink(missing_ok=True)
admin = lambda sql: subprocess.run(
    ["psql", "-qXd", "postgres", "-c", sql], check=True, stderr=subprocess.DEVNULL
)
admin(f'drop database if exists "{name}"')
admin(f'create database "{name}"')
part = lambda n: f"abs(hash({SERIES})::hugeint) % 40 < {n}"
one = lambda sql: psql(sql).strip()
numbers = lambda r: tuple(r[k] for k in ("added", "changed", "removed", "unchanged"))
everything = lambda: one(
    "select md5(string_agg(t::text, '' order by game_id, player_id)) from player_games t"
)
build = rows.build


def refused(why: str, **k) -> None:
    before = everything(), one("select count(*) from pipeline.load_log_matches")
    try:
        sync(ids=ids, **k)
    except SystemExit as e:
        assert why in str(e), e
        assert before == (everything(), one("select count(*) from pipeline.load_log_matches")), (
            "something was saved"
        )
        status, message = one(
            "select status, message from pipeline.load_logs order by id desc limit 1"
        ).split("|", 1)
        assert why in message and status == (
            "failed" if "check" in why or "one_winner" in why else "refused"
        ), (status, message)
        print("ok  refused, nothing saved:", str(e).splitlines()[0][:150])
        return
    raise SystemExit("this should have been refused: " + why)


try:
    r = sync(ids=ids, only=f"source = 'grid' and {part(2)}")
    first = r["added"]
    assert first > 20 and numbers(r) == (first, 0, 0, 0), r
    team_numbers = dict(x.split("|") for x in one("select slug, id from teams").split())
    print(f"ok  first load: {first} starter matches")
    r = sync(ids=ids, only=f"source = 'grid' and {part(2)}")
    assert (
        numbers(r) == (0, 0, 0, first)
        and one("select count(distinct load_log_id) from pipeline.load_log_matches") == "1"
    ), r
    print(
        "ok  the same files again: nothing written, and the log says so:",
        one("select status, matches_unchanged from pipeline.load_logs order by id desc limit 1"),
    )
    r = sync(ids=ids, only=part(2))
    added = r["added"]
    assert added > 5 and numbers(r) == (added, 0, 0, first), r
    assert one("select count(*) from games where source = 'open access'") != "0"
    print(f"ok  new Open Access matches: {added} added, {first} not touched")
    now, total = everything(), first + added

    one(
        "update player_games set kills = 99 where game_id in (select g.id from games g join matches m on m.id = g.match_id where m.id in (select min(id) from matches where status = 'played' union select max(id) from matches where status = 'played')); update pipeline.match_hashes set content_hash = 'old' where match_id in (select min(id) from matches where status = 'played' union select max(id) from matches where status = 'played')"
    )
    assert everything() != now
    r = sync(ids=ids, only=part(2))
    assert numbers(r) == (0, 2, 0, total - 2) and everything() == now, r
    print("ok  2 changed matches: only those 2 replaced, all numbers right again")

    refused("would be removed", only=f"source = 'grid' and {part(1)}")
    one("update pipeline.match_hashes set content_hash = 'old'")
    refused("changed, although the rules did not", only=part(2))
    r = sync(ids=ids, only=part(2), accept="test")
    assert numbers(r) == (0, total, 0, 0) and everything() == now, r
    print("ok  the same large change with --accept: done, numbers the same")

    # a planned match, then it is played: it leaves the plan and keeps its number
    Stage = sync_module.Stage
    not_counted = Stage.not_counted
    teams = "team1_id, team2_id"

    def with_plan(s, *of):
        not_counted(s, *of)
        s.db.execute("delete from planned")
        s.db.execute(f"""insert into planned select distinct on ({SERIES}) {SERIES}, split_part(event, ' - ', 1), event, 'Finals', 3, started_at, {teams}, null, null, null from b.games
            where {part(3)} and not ({part(2)}) and started_at >= '{SINCE}' and event in (select event from g)
              and {teams.split(", ")[0]} in (select team from team_name) and {teams.split(", ")[1]} in (select team from team_name)""")
        s.db.execute("delete from planned where series in (select series from g)")

    Stage.not_counted = with_plan
    sync(ids=ids, only=part(2))
    planned = set(one("select id from matches where status = 'planned'").split())
    assert planned, "no planned match to test with"
    r = sync(ids=ids, only=part(3), accept="test")
    assert r["changed"] >= len(planned) and r["removed"] == 0, r
    played = set(one("select id from matches where status = 'played'").split())
    assert planned <= played
    print(f"ok  {len(planned)} planned matches were played: another status, same numbers")
    Stage.not_counted = not_counted
    sync(ids=ids, only=part(2), accept="test")
    assert everything() == now

    # a league we have never seen, and an update that is stopped half way
    known = dict(rows.LEAGUES)
    gone = one(
        "select l.name from leagues l join tournaments t on t.league_id = l.id join matches m on m.tournament_id = t.id group by 1 order by count(*) desc limit 1"
    )
    key = next(k for k, v in known.items() if gone in (k, v[0]))
    del rows.LEAGUES[key]
    sync(ids=ids, only=part(2))
    assert one("select count(*) from tournaments where tier is null") != "0" and everything() == now
    rows.LEAGUES.update(known)
    sync(ids=ids, only=part(2))
    assert one("select count(*) from tournaments where tier is null") == "0"
    print("ok  a new league does not stop the update")
    one("update pipeline.match_hashes set content_hash = 'old'")
    before = everything()
    shutil.copy(ids, ids.with_suffix(".2"))
    p = subprocess.Popen(
        [
            sys.executable,
            "-c",
            f"import sync; from pathlib import Path; sync.sync(ids=Path({str(ids.with_suffix('.2'))!r}), only={part(2)!r}, accept='test')",
        ],
        start_new_session=True,
        stderr=subprocess.DEVNULL,
    )
    while (
        p.poll() is None
        and one(
            f"select count(*) from pg_stat_activity where datname = '{name}' and query ilike 'copy %'"
        )
        == "0"
    ):
        time.sleep(0.02)
    stopped = p.poll() is None
    os.killpg(p.pid, signal.SIGKILL) if stopped else None
    p.wait()
    time.sleep(1)
    ids.with_suffix(".2").unlink(missing_ok=True)
    assert (
        stopped
        and everything() == before
        and one("select count(*) from pipeline.match_hashes where content_hash <> 'old'") == "0"
    ), "a stopped update left something"
    sync(ids=ids, only=part(2), accept="test")
    assert everything() == now
    assert "stopped half way" in one(
        "select message from pipeline.load_logs where status = 'failed' order by id desc limit 1"
    )
    print(
        "ok  an update killed while writing: nothing saved, the next one repairs it and the log says it"
    )

    def two_winners(s):
        lists, tables = build(s)
        tables["team_games"] = f"select * replace (true as is_winner) from ({tables['team_games']})"
        return lists, tables

    rows.build = two_winners
    one(
        "update pipeline.match_hashes set content_hash = 'old' where match_id = (select min(id) from matches where status = 'played')"
    )
    refused("one_winner", only=part(2), accept="test")

    def lost_player(s):
        lists, tables = build(s)
        tables["player_games"] = f"select * replace (0 as kills) from ({tables['player_games']})"
        return lists, tables

    rows.build = lost_player
    refused("a check failed", only=part(2), accept="test")

    # every column of every table counts: change only the last one, and the match must be seen as changed
    def last_column(table):
        def changed(s):
            lists, tables = build(s)
            c = s.db.execute(f"select * from ({tables[table]}) limit 0").description[-1][0]
            tables[table] = f"select * replace (null as {c}) from ({tables[table]})"
            return lists, tables

        return changed

    with_x = ["events.movement", "events.kills", "events.casts"]
    for table in with_x:
        rows.build = last_column(table)
        r = sync(ids=ids, only=part(2), plan=True)
        assert r["changed"] > 20, (table, r)
    rows.build = build
    print("ok  a change in one column of the events is seen")

    # a new number: one column, one expression
    def more(s):
        lists, tables = build(s)
        tables["team_games"] = (
            f"select *, length(team_id::varchar) as new_number from ({tables['team_games']})"
        )
        return lists, tables

    rows.build = more
    one("alter table team_games add column new_number int")
    sync_module.code_version = lambda: "new"
    r = sync(ids=ids, only=part(2))
    assert (
        str(r["changed"]) == one("select count(*) from matches where status = 'played'")
        and one("select count(*) from team_games where new_number is null") == "0"
    ), r
    assert one("select count(new_number) > 0 from team_game_facts") == "t", (
        "the view does not show the new column"
    )
    print("ok  a new column: filled for every game and visible in the views")
    # an old column goes, while the views still show it
    extra = WORK / f"tmp/{name}-versions"
    shutil.rmtree(extra, ignore_errors=True)
    extra.mkdir()
    (extra / "test.py").write_text("""from alembic import op
revision, down_revision = "test", "0001"
def upgrade(): op.execute("alter table teams drop column main_colour; alter table teams rename column short_name to tag")
""")
    pg.migrate(extra)
    assert one("select version_num from pipeline.alembic_version") == "test"
    shutil.rmtree(extra)
    assert (
        one(
            "select count(*) from information_schema.columns where table_schema = 'public' and column_name = 'main_colour'"
        )
        == "0"
    )
    print("ok  a column removed and one renamed: the views follow")
    assert (
        team_numbers.items()
        <= dict(x.split("|") for x in one("select slug, id from teams").split()).items()
    )
    print("ok  our own numbers stayed the same through all of it")
finally:
    admin(f'drop database if exists "{name}"')
    ids.unlink(missing_ok=True)
