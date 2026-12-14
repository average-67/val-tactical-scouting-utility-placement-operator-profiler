import tempfile
from typing import TYPE_CHECKING

from sqlalchemy import create_engine

if TYPE_CHECKING:
    from pathlib import Path

    from sqlalchemy import Engine


# a read-only reader (the API, possibly on a read-only disk) spills to the system temp folder; the
# writer spills next to its database
# `limit` caps DuckDB's own memory (spilling to disk past it): the export and the evaluation open
# one build connection per worker process, and DuckDB's default is 80% of the machine's memory each
def connect(path: Path, *, read_only: bool, limit: str | None = None) -> Engine:
    temp = tempfile.gettempdir() if read_only else str(path.parent)
    config = {"temp_directory": temp, **({"memory_limit": limit, "threads": 2} if limit else {})}
    return create_engine(
        f"duckdb:///{path}", connect_args={"read_only": read_only, "config": config}
    )
