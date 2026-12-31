from typing import TYPE_CHECKING, LiteralString

from psycopg import sql

from grid_loader.database.connection import column, value
from grid_loader.database.staging import table
from grid_loader.rows.numbers import Numbers
from grid_loader.rows.tables import LISTS
from grid_loader.settings import OPPONENTS_SINCE

if TYPE_CHECKING:
    from datetime import datetime

    from psycopg import Connection

    from grid_loader.rows.tables import Rows

MET = """
select unnest(array[m.team_1_id, m.team_2_id]) from matches m
where m.status = 'played' and m.started_at >= %s
  and exists (select from teams t where t.is_tracked and t.id in (m.team_1_id, m.team_2_id))
"""


class EmptyDatabaseError(RuntimeError):
    pass


def numbers(db: Connection) -> Numbers:
    found = Numbers(db.execute("select kind, grid_id, id from data_loading.grid_ids"))
    if not found.by_kind["match"] and value(db, "select exists (select from matches)"):
        msg = "The database has matches, but data_loading.grid_ids is empty. Nothing was changed."
        raise EmptyDatabaseError(msg)
    return found


def checked_at(db: Connection) -> datetime:
    found = value(
        db, "select max(grid_checked_at) from data_loading.load_logs where status = 'completed'"
    )
    if found is None:
        msg = "This database is empty: fill it once with `grid-loader load`"
        raise EmptyDatabaseError(msg)
    return found


def grid_ids(
    db: Connection, kind: str, where: LiteralString, *parameters: object
) -> frozenset[str]:
    query = "select grid_id from data_loading.grid_ids where kind = %s and id in ("
    return frozenset(column(db, f"{query}{where})", kind, *parameters))


def has_open_access(db: Connection) -> bool:
    return value(db, "select exists (select from games where source = 'open access')")


def our_teams(db: Connection) -> frozenset[str]:
    return grid_ids(db, "team", "select id from teams where is_tracked")


def met_teams(db: Connection) -> frozenset[str]:
    return grid_ids(db, "team", MET, OPPONENTS_SINCE)


def team_names(db: Connection) -> frozenset[str]:
    return frozenset(column(db, "select name from teams"))


def patches(db: Connection) -> list[tuple[datetime, str]]:
    return db.execute(
        "select g.started_at, p.game_version from games g join patches p on p.id = g.patch_id"
    ).fetchall()


def fields(db: Connection) -> dict[str, str]:
    return dict(db.execute("select name, fields from data_loading.grid_fields").fetchall())


def save_fields(db: Connection, found: dict[str, str]) -> None:
    with db.cursor() as cursor:
        cursor.executemany(
            "insert into data_loading.grid_fields (name, fields) values (%s, %s) "
            "on conflict (name) do update set fields = excluded.fields",
            list(found.items()),
        )


def only_new(db: Connection, lists: Rows) -> Rows:
    found: Rows = {}
    for kind, rows in lists.items():
        name = table(LISTS[kind])
        here = set(column(db, sql.SQL("select id from {}").format(name)))
        new = [row for row in rows if row.id not in here]
        if new and "slug" in kind._fields:
            taken = set(column(db, sql.SQL("select slug from {}").format(name)))
            new = [row._replace(slug=_free(row.slug, taken)) for row in new]
        found[kind] = new
    return found


def _free(slug: str, taken: set[str]) -> str:
    number, free = 1, slug
    while free in taken:
        number += 1
        free = f"{slug}-{number}"
    taken.add(free)
    return free
