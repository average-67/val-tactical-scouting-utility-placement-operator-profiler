import tempfile
from typing import TYPE_CHECKING

from sqlalchemy import create_engine

if TYPE_CHECKING:
    from pathlib import Path

    from sqlalchemy import Engine


# a read-only reader (the API, possibly on a read-only disk) spills to the system temp folder; the
# writer spills next to its database
def connect(path: Path, *, read_only: bool) -> Engine:
    temp = tempfile.gettempdir() if read_only else str(path.parent)
    return create_engine(
        f"duckdb:///{path}",
        connect_args={"read_only": read_only, "config": {"temp_directory": temp}},
    )
