import hashlib
from dataclasses import dataclass, field
from pathlib import Path
from typing import TYPE_CHECKING

from grid_loader.database.connection import value
from vantage_database import MIGRATIONS

if TYPE_CHECKING:
    from datetime import datetime

    from psycopg import Connection

PACKAGE = Path(__file__).resolve().parents[1]
RULES = ("read", "rows", "data")
LONGEST_MESSAGE = 1000


class RefusedError(RuntimeError):
    pass


@dataclass(slots=True)
class Changes:
    added: int = 0
    changed: int = 0
    removed: int = 0
    unchanged: int = 0
    problems: list[str] = field(default_factory=list)

    @property
    def written(self) -> int:
        return self.added + self.changed + self.removed

    def __str__(self) -> str:
        return (
            f"{self.added} new, {self.changed} changed, "
            f"{self.removed} removed, {self.unchanged} the same"
        )


def code_version() -> str:
    rules = [
        path
        for folder in RULES
        for path in (PACKAGE / folder).rglob("*")
        if path.suffix in {".py", ".json"}
    ]
    files = sorted(rules) + sorted(MIGRATIONS.glob("[0-9]*"))
    return hashlib.md5(b"".join(f.read_bytes() for f in files), usedforsecurity=False).hexdigest()


def start(db: Connection, kind: str) -> int:
    db.execute(
        "update data_loading.load_logs set status = 'failed', finished_at = now(), "
        "message = 'stopped half way, nothing was saved' where status = 'running'"
    )
    return value(
        db,
        "insert into data_loading.load_logs (kind, code_version) values (%s, %s) returning id",
        kind,
        code_version(),
    )


def fail(db: Connection, log_id: int, error: BaseException) -> None:
    status = "refused" if isinstance(error, RefusedError) else "failed"
    db.execute(
        "update data_loading.load_logs set status = %s, finished_at = clock_timestamp(), "
        "message = %s where id = %s and status = 'running'",
        (status, (str(error) or type(error).__name__)[:LONGEST_MESSAGE], log_id),
    )


def complete(
    db: Connection, log_id: int, changes: Changes, checked_at: datetime, said: list[str]
) -> None:
    db.execute(
        "update data_loading.load_logs set status = 'completed', finished_at = clock_timestamp(), "
        "message = %s, grid_checked_at = %s, matches_added = %s, matches_changed = %s, "
        "matches_removed = %s, matches_unchanged = %s where id = %s",
        (
            "; ".join(said)[:LONGEST_MESSAGE] or None,
            checked_at,
            changes.added,
            changes.changed,
            changes.removed,
            changes.unchanged,
            log_id,
        ),
    )
