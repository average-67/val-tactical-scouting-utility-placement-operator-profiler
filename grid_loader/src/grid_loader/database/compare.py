from typing import TYPE_CHECKING

from psycopg import sql

from grid_loader.database.connection import value
from grid_loader.database.log import Changes, code_version
from grid_loader.database.staging import staged
from grid_loader.rows.tables import MATCHES

if TYPE_CHECKING:
    from datetime import datetime

    from psycopg import Connection
    from psycopg.sql import Composed

MOST_REMOVED = 0.01
MOST_CHANGED = 0.10
FEW = 10
MATCH_COLUMN = {"matches": "id", "games": "match_id", "veto_steps": "match_id"}

NEW_HASHES = """
create temp table new_hashes as
select match_id, md5(string_agg(part, '' order by part collate "C")) content_hash
from ({}) parts group by match_id
"""
PART = """
select {match} match_id,
  {name} || md5(string_agg(line::text, E'\\n' order by line::text collate "C")) part
from {staged} line {games} group by 1
"""
CHANGES = """
create temp table match_changes as
select coalesce(n.match_id, m.id) match_id,
  case
    when m.id is null then 'added'
    when n.match_id is null then 'removed'
    when h.content_hash is distinct from n.content_hash then 'changed'
    else 'unchanged'
  end change,
  coalesce(m.status = 'played', false) was_played,
  coalesce(x.status = 'played', false) is_played
from new_hashes n
full join matches m on m.id = n.match_id
left join data_loading.match_hashes h on h.match_id = m.id
left join new_matches x on x.id = n.match_id
"""


def compare(db: Connection, checked_at: datetime, *, is_full: bool) -> Changes:
    parts = sql.SQL(" union all ").join(_part(name) for name in MATCHES.values())
    db.execute(sql.SQL(NEW_HASHES).format(parts))
    db.execute(CHANGES + ("" if is_full else " where n.match_id is not null"))
    counted = db.execute("select change, count(*) from match_changes group by 1").fetchall()
    changes = Changes(**dict(counted))
    changes.problems = _problems(db, checked_at)
    return changes


def of_match(name: str, row: str) -> tuple[Composed, Composed]:
    if own := MATCH_COLUMN.get(name):
        return sql.SQL("{}").format(sql.Identifier(row, own)), sql.SQL("").format()
    join = sql.SQL("join {} g on g.id = {}").format(staged("games"), sql.Identifier(row, "game_id"))
    return sql.SQL("{}").format(sql.Identifier("g", "match_id")), join


def _part(name: str) -> Composed:
    match, games = of_match(name, "line")
    return sql.SQL(PART).format(
        match=match, name=sql.Literal(name), staged=staged(name), games=games
    )


def _problems(db: Connection, checked_at: datetime) -> list[str]:
    row = db.execute(
        "select count(*), count(*) filter (where not is_played), "
        "count(*) filter (where is_played and change = 'changed') "
        "from match_changes where was_played"
    ).fetchone()
    played, gone, changed = row or (0, 0, 0)
    found = []
    if gone > max(FEW, played * MOST_REMOVED):
        found.append(f"{gone} of {played} matches would be removed")
    if changed > max(FEW, played * MOST_CHANGED) and not has_new_rules(db):
        found.append(f"{changed} of {played} matches changed, although the rules did not")
    newest = value(
        db,
        "select max(grid_checked_at) from data_loading.load_logs where status = 'completed'",
    )
    if newest and checked_at < newest:
        found.append("the database is newer than the match files")
    return found


def has_new_rules(db: Connection) -> bool:
    last = value(
        db,
        "select code_version from data_loading.load_logs "
        "where status = 'completed' and kind = 'full' order by id desc limit 1",
    )
    return last != code_version()
