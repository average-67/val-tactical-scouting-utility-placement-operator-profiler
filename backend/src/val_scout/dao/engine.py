import tempfile
from typing import TYPE_CHECKING

from sqlalchemy import create_engine, event

if TYPE_CHECKING:
    from pathlib import Path

    from sqlalchemy import Engine


# a read-only reader (the API, possibly on a read-only disk) spills to the system temp folder; the
# writer spills next to its database. `limit` caps the connection's own memory (DuckDB defaults
# to 80% of the machine for each connection, so two workers and the parent would each take that),
# and two threads per capped connection.
BUILD_LIMIT = "1GB"
# the server shares 1 GB with Python and the answer cache (.railway/railway.ts)
SERVE_LIMIT = "256MB"


def connect(path: Path, *, read_only: bool, limit: str | None = None) -> Engine:
    temp = tempfile.gettempdir() if read_only else str(path.parent)
    # a stored start is read back in this zone: the machine's own would move the dates shown
    config = {"temp_directory": temp, "TimeZone": "UTC"} | (
        {"memory_limit": limit, "threads": 2} if limit else {}
    )
    return create_engine(
        f"duckdb:///{path}", connect_args={"read_only": read_only, "config": config}
    )


def serve(path: Path) -> Engine:
    engine = connect(path, read_only=True)
    # set after opening: DuckDB refuses a second connection to one file with another configuration
    event.listen(engine, "connect", lambda db, _: db.execute(f"SET memory_limit='{SERVE_LIMIT}'"))
    return engine
