from datetime import UTC, datetime
from typing import TYPE_CHECKING

from grid_loader import nightly
from grid_loader.database import known, log
from grid_loader.database.compare import compare, has_new_rules
from grid_loader.database.connection import only_one
from grid_loader.database.log import Changes, RefusedError
from grid_loader.database.staging import Staging
from grid_loader.database.write import News, write
from grid_loader.read.sources import files
from grid_loader.rows.update import Before, Update
from vantage_database import migrate

if TYPE_CHECKING:
    from psycopg import Connection

    from grid_loader.grid.client import Client
    from grid_loader.rows.update import Found
    from grid_loader.settings import Folders


def load(url: str, folders: Folders, *, accept: str = "") -> Changes:
    with only_one(url) as db:
        migrate(url)
        log_id = log.start(db, "full")
        try:
            changes = _full(db, folders, log_id, accept)
        except BaseException as e:
            log.fail(db, log_id, e)
            raise
        known.save_fields(db, files.fields(folders))
        return changes


def plan(url: str, folders: Folders) -> Changes:
    with only_one(url) as db:
        migrate(url)
        return _full(db, folders)


def load_new(url: str, client: Client, now: datetime | None = None, *, accept: str = "") -> Changes:
    with only_one(url) as db:
        migrate(url)
        log_id = log.start(db, "only_new")
        try:
            return _night(db, client, now or datetime.now(UTC), log_id, accept)
        except BaseException as e:
            log.fail(db, log_id, e)
            raise


def _full(db: Connection, folders: Folders, log_id: int | None = None, accept: str = "") -> Changes:
    found = files.read(folders)
    changes, news = _compared(db, found, Before())
    if log_id is None:
        return changes
    if changes.changed and has_new_rules(db):
        news.said.insert(0, "new rules")
    return _save(db, log_id, changes, news, accept)


def _night(db: Connection, client: Client, now: datetime, log_id: int, accept: str) -> Changes:
    found, before = nightly.read(db, client, now)
    if not found.listings:
        nothing = Changes()
        log.complete(db, log_id, nothing, found.checked_at, found.said)
        return nothing
    return _save(db, log_id, *_compared(db, found, before), accept)


def _compared(db: Connection, found: Found, before: Before) -> tuple[Changes, News]:
    staging, numbers = Staging(db), known.numbers(db)
    is_full = found.hackathon is not None
    lists = Update(found, before, numbers, staging.add).lists()
    staging.add(lists if is_full else known.only_new(db, lists))
    staging.ready()
    changes = compare(db, found.checked_at, is_full=is_full)
    return changes, News(numbers.unsaved(), found.checked_at, found.said, is_full)


def _save(db: Connection, log_id: int, changes: Changes, news: News, accept: str) -> Changes:
    if changes.problems and not accept:
        msg = (
            f"Nothing was changed: {' and '.join(changes.problems)}. "
            'If this is right, run again with --accept "reason".'
        )
        raise RefusedError(msg)
    if accept:
        news.said.insert(0, accept)
    write(db, log_id, changes, news)
    return changes
