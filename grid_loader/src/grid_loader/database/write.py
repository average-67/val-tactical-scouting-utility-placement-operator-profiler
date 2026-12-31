from typing import TYPE_CHECKING, Any, NamedTuple

from psycopg import sql

from grid_loader.database import log
from grid_loader.database.compare import of_match
from grid_loader.database.staging import columns, staged, table
from grid_loader.rows.tables import LISTS, MATCHES
from vantage_database import CHECKS

if TYPE_CHECKING:
    from datetime import datetime

    from psycopg import Connection

    from grid_loader.database.log import Changes
    from grid_loader.rows.numbers import Saved

MOST_REPLACED = 0.3
UPSERT = """
insert into {table} as t ({columns}) select {columns} from {staged}
on conflict (id) do update set ({columns}) = row({excluded})
where ({mine}) is distinct from ({excluded})
"""
UNUSED = "delete from {table} t where not exists (select from {staged} n where n.id = t.id)"
OUTDATED = """
delete from matches where id in (
  select match_id from match_changes where change in ('changed', 'removed'))
"""
INSERT = """
insert into {table} ({columns}) select {values}
from {staged} x {games} join match_changes c on c.match_id = {match}
where c.change = any(%s) order by {order}
"""
HASHES = """
insert into data_loading.match_hashes (match_id, content_hash, load_log_id)
select match_id, content_hash, %s from new_hashes join match_changes using (match_id)
where change = any(%s) order by 1
"""
IDS = """
insert into data_loading.grid_ids (kind, grid_id, id) values (%s, %s, %s)
on conflict (kind, grid_id) do update set id = excluded.id
"""


class CheckFailedError(RuntimeError):
    pass


class News(NamedTuple):
    ids: list[Saved]
    checked_at: datetime
    said: list[str]
    is_full: bool


def write(db: Connection, log_id: int, changes: Changes, news: News) -> None:
    with db.transaction():
        for kind, name in LISTS.items():
            _upsert(db, kind, name)
        if changes.written:
            _write_matches(db, log_id, changes, is_full=news.is_full)
        with db.cursor() as cursor:
            cursor.executemany(IDS, news.ids)
        if news.is_full:
            for name in reversed(LISTS.values()):
                _delete_unused(db, name)
        db.execute("analyze")
        _check(db)
        log.complete(db, log_id, changes, news.checked_at, news.said)
    if changes.written:
        db.execute("vacuum analyze")


def _upsert(db: Connection, kind: type[Any], name: str) -> None:
    db.execute(
        sql.SQL(UPSERT).format(
            table=table(name),
            staged=staged(name),
            columns=columns(kind),
            excluded=columns(kind, "excluded"),
            mine=columns(kind, "t"),
        )
    )


def _write_matches(db: Connection, log_id: int, changes: Changes, *, is_full: bool) -> None:
    db.execute(
        "insert into data_loading.load_log_matches (load_log_id, match_id, change) "
        "select %s, match_id, change::match_change from match_changes where change <> 'unchanged'",
        (log_id,),
    )
    outdated = changes.changed + changes.removed
    is_new = is_full and outdated > MOST_REPLACED * (outdated + changes.unchanged)
    wanted = ["added", "changed", *(["unchanged"] if is_new else [])]
    if outdated:
        db.execute("truncate matches cascade" if is_new else OUTDATED)
    for kind, name in MATCHES.items():
        match, games = of_match(name, "x")
        query = sql.SQL(INSERT).format(
            table=table(name),
            columns=columns(kind),
            values=columns(kind, "x"),
            staged=staged(name),
            games=games,
            match=match,
            order=sql.SQL(", ").join(sql.Identifier("x", c) for c in kind._fields[:3]),
        )
        db.execute(query, (wanted,))
    db.execute(HASHES, (log_id, wanted))


def _delete_unused(db: Connection, name: str) -> None:
    if db.execute(sql.SQL("select 1 from {} limit 1").format(staged(name))).fetchone():
        db.execute(sql.SQL(UNUSED).format(table=table(name), staged=staged(name)))


def _check(db: Connection) -> None:
    results = db.execute(CHECKS.read_bytes()).fetchall()
    if wrong := [f"{test}: {count}" for test, count in results if count]:
        msg = f"a check failed: {'; '.join(wrong)}"
        raise CheckFailedError(msg)
