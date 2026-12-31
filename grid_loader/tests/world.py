from dataclasses import dataclass, field
from typing import TYPE_CHECKING

from fake_files import FakeMatch, FakeTeam, day, write_hackathon, write_open_access
from grid_loader import update
from grid_loader.settings import Folders

if TYPE_CHECKING:
    from datetime import datetime
    from pathlib import Path

    import psycopg

    from grid_loader.database.log import Changes

BLUE, RED = FakeTeam("10", "Blue"), FakeTeam("20", "Red")
GREEN, WHITE = FakeTeam("30", "Green"), FakeTeam("40", "White")
TODAY = day(6, 1)


def hackathon_matches() -> list[FakeMatch]:
    return [
        FakeMatch("h1", BLUE, RED, day(3, 1)),
        FakeMatch("h2", RED, BLUE, day(3, 8), winners=("red", "blue", "red")),
    ]


def open_matches() -> list[FakeMatch]:
    return [
        FakeMatch("o1", BLUE, GREEN, day(4, 1)),
        FakeMatch("o2", GREEN, WHITE, day(4, 8)),
        FakeMatch("o3", BLUE, GREEN, day(4, 15), is_valid=False),
        FakeMatch("p1", RED, GREEN, day(6, 5)),
    ]


@dataclass
class World:
    folder: Path
    url: str
    hackathon: list[FakeMatch] = field(default_factory=hackathon_matches)
    open_access: list[FakeMatch] = field(default_factory=open_matches)
    listed_at: datetime = TODAY

    def folders(self) -> Folders:
        write_hackathon(self.folder / "hackathon", self.hackathon)
        everything = [*self.hackathon, *self.open_access]
        write_open_access(self.folder / "open", everything, self.listed_at)
        return Folders.checked(self.folder / "hackathon", self.folder / "open")

    def load(self, accept: str = "") -> Changes:
        return update.load(self.url, self.folders(), accept=accept)


def content(db: psycopg.Connection) -> dict[str, list[str]]:
    tables = db.execute(
        "select schemaname || '.' || tablename from pg_tables "
        "where schemaname in ('public', 'events', 'raw') and tablename <> 'alembic_version'"
    ).fetchall()
    return {
        name: [
            row[0] for row in db.execute(f"select line::text from {name} line order by 1".encode())
        ]
        for (name,) in tables
    }


def one(db: psycopg.Connection, query: str, *parameters: object) -> tuple:
    found = db.execute(query.encode(), parameters).fetchone()
    assert found is not None
    return found


def last_log(db: psycopg.Connection) -> tuple[str, str]:
    status, message = one(
        db,
        "select status::text, coalesce(message, '') from data_loading.load_logs "
        "order by id desc limit 1",
    )
    return status, message
