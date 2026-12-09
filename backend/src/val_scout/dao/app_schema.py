from sqlalchemy import JSON, BigInteger, Boolean, Column, Double, MetaData, String, Table

# the app database `export` writes and the API reads: aggregates only, under the privacy
# floor (core/floor.py). An absent key part (window, map, side, ...) is "", never null (primary key)
metadata = MetaData()


def _key(name: str) -> Column:
    return Column(name, String, primary_key=True, default="")


def _counts(*names: str) -> list[Column]:
    return [Column(n, BigInteger) for n in names]


def _strings(*names: str) -> list[Column]:
    return [Column(n, String) for n in names]


ANSWER_KEY = ("feature", "team", "window", "opponent", "map")
answers = Table(
    "answers",
    metadata,
    *map(_key, ANSWER_KEY),
    Column("payload", JSON, nullable=False),
)

# keys the export left out because of the privacy floor (a veto over one series): no counts
suppressed = Table("suppressed", metadata, *map(_key, ANSWER_KEY))

# the map outline over the kept games: cells and labels with their samples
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
