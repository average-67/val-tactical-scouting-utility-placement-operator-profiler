import os
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path
from typing import Self

DATA = Path(__file__).parent / "data"
TITLE = "val"
OPPONENTS_SINCE = datetime(2025, 1, 1, tzinfo=UTC)


class SettingsError(RuntimeError):
    pass


def database_url() -> str:
    if url := os.environ.get("DATABASE_URL"):
        return url
    msg = "DATABASE_URL is not set: the address of the PostgreSQL database"
    raise SettingsError(msg)


@dataclass(frozen=True, slots=True)
class Folders:
    hackathon: Path
    open_access: Path

    @classmethod
    def checked(cls, hackathon: Path, open_access: Path) -> Self:
        for needed in (hackathon / "meta/games.csv", open_access / TITLE / "catalog.json.zst"):
            if not needed.is_file():
                msg = f"no match files: {needed} is missing"
                raise SettingsError(msg)
        return cls(hackathon, open_access / TITLE)
