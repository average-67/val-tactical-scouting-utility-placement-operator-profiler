import os
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path
from typing import Self

DATA = Path(__file__).parent / "data"
TITLE = "val"
OUR_TEAMS_SINCE = datetime(2022, 1, 1, tzinfo=UTC)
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
    open_access: Path | None

    @classmethod
    def checked(cls, hackathon: Path, open_access: Path) -> Self:
        has_open_access = open_access.is_dir()
        needed = [hackathon / "meta/games.csv"]
        if has_open_access:
            needed.append(open_access / TITLE / "catalog.json.zst")
        for file in needed:
            if not file.is_file():
                msg = f"no match files: {file} is missing"
                raise SettingsError(msg)
        return cls(hackathon, open_access / TITLE if has_open_access else None)
