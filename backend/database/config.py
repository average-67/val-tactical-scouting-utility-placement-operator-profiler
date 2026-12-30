"""Where everything is. No keys in here. A test, another computer or a server sets the names in capitals in its environment."""

import os
from pathlib import Path

HOME = Path(__file__).resolve().parent
REPO = HOME.parents[1]
ROOT = next(
    (p for p in REPO.parents if (p / "stl-hackathon-2026-grid-starter").is_dir()), REPO.parent
)  # the folder with the match files
folder = lambda name, usual: Path(os.environ.get(name) or usual)

DATABASE = (
    os.environ.get("DATABASE_URL") or "vantage-db"
)  # a database on this computer, or an address: postgresql://...
TITLE, SERIES = (
    "val",
    "series_id",
)  # GRID's short name of the game; the column of the reader's file that holds the match
SINCE = "2025-01-01"  # opponents: every match from this day on, of the teams a hackathon team met from this day on. Hackathon teams have no first day

STARTER = folder("STL_DATA_DIR", ROOT / "stl-hackathon-2026-grid-starter")
OPEN_ACCESS = folder("GRID_OA_DIR", ROOT / "grid-open-access")
FILES = folder("DATABASE_FILES", ROOT / "database-files/vantage")  # never in git
IDS = (
    FILES / "ids.duckdb"
)  # which of our numbers belongs to which GRID ID: cannot be made again, never leaves this computer
BUILD = FILES / "build/build.duckdb"  # what the reader makes from the match files
WORK = FILES / "work"  # temporary, can be deleted
(WORK / "tmp").mkdir(parents=True, exist_ok=True)

if "://" not in DATABASE:  # the PostgreSQL of this computer
    os.environ.setdefault("PGHOST", str(ROOT / "builds/pg/lookout/sock"))
    os.environ.setdefault("PGPORT", "5544")
