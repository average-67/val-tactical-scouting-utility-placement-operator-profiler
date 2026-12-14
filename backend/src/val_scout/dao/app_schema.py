import json
from compression import zstd
from typing import Any

from sqlalchemy import (
    JSON,
    BigInteger,
    Boolean,
    Column,
    Double,
    LargeBinary,
    MetaData,
    String,
    Table,
    TypeDecorator,
)

# Aggregates only; apply the privacy floor (core/floor.py).
# An absent key part is "", never null (primary key).
metadata = MetaData()


def _key(name: str) -> Column:
    return Column(name, String, primary_key=True, default="")


def _counts(*names: str) -> list[Column]:
    return [Column(n, BigInteger) for n in names]


def _strings(*names: str) -> list[Column]:
    return [Column(n, String) for n in names]


ANSWER_KEY = ("feature", "team", "window", "opponent", "map")


def pack(text: str) -> bytes:
    return zstd.compress(text.encode())


def unpack(frame: bytes) -> str:
    return zstd.decompress(frame).decode()


# An answer is JSON stored as one zstd frame per row. DuckDB's own zstd compresses a vector of
# rows together, so reading one answer decompressed thousands: 5 ms a lookup and 46 ms for a
# sheet's 24 answers, against 1 ms and 2 ms with a frame per row (measured 2026-12-13).
class Packed(TypeDecorator[Any]):
    impl = LargeBinary
    cache_ok = True

    def process_bind_param(self, value: Any, dialect: Any) -> bytes | None:  # noqa: ANN401, ARG002
        return None if value is None else pack(json.dumps(value))

    def process_result_value(self, value: Any, dialect: Any) -> Any:  # noqa: ANN401, ARG002
        return None if value is None else json.loads(unpack(value))


answers = Table(
    "answers",
    metadata,
    *map(_key, ANSWER_KEY),
    Column("payload", Packed, nullable=False),
)

# keys the export left out because of the privacy floor (a veto over one series): no counts
suppressed = Table("suppressed", metadata, *map(_key, ANSWER_KEY))

outline = Table(
    "outline",
    metadata,
    Column("map", String),
    *_counts("i", "j", "n", "maps", "bins"),
    *(Column(c, Double) for c in ("x0", "x1", "y0", "y1")),
)
labels = Table(
    "labels",
    metadata,
    *_strings("map", "label"),
    *_counts("x", "y", "n", "maps"),
)
COUNTERS = (outline, labels)

catalog_teams = Table(
    "catalog_teams",
    metadata,
    Column("team", String, primary_key=True),
    *_strings("name", "tag", "league"),
    *_counts("maps", "wins", "series", "series_won"),
    Column("series_hidden", Boolean, nullable=False),
)
catalog_windows = Table(
    "catalog_windows",
    metadata,
    Column("team", String, primary_key=True),
    Column("window", String, primary_key=True),
    Column("games", BigInteger),
)
manifest = Table(
    "manifest",
    metadata,
    Column("key", String, primary_key=True),
    Column("value", JSON, nullable=False),
)
