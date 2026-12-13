import hashlib
import json
from typing import TYPE_CHECKING

from val_scout.dao.app import AppDao
from val_scout.dao.engine import connect
from val_scout.export import build

if TYPE_CHECKING:
    from pathlib import Path

# The digest changes only with a deliberate change of the export (`EXPORT_VERSION`): a refactor
# that moves code must leave every table of the synthetic export byte for byte as it was.
GOLDEN = "81acdf6f0c3e6f905098ec027402e529f9ff3cf7c0078bf79f151572b8d3603d"
SKIP = {"manifest"}  # holds the run's own timings


def digest(app_path: Path) -> str:
    app = connect(app_path, read_only=True)
    try:
        tables = {
            name: sorted(json.dumps(dict(r), sort_keys=True, default=str) for r in found)
            for name, _, found in AppDao(app).rows()
            if name not in SKIP
        }
    finally:
        app.dispose()
    return hashlib.sha256(json.dumps(tables, sort_keys=True).encode()).hexdigest()


def test_the_synthetic_export_is_unchanged(shared_db3: Path, tmp_path: Path) -> None:
    engine = connect(shared_db3, read_only=True)
    try:
        assert build.run(engine, tmp_path / "app.duckdb", workers=1).findings == 0
    finally:
        engine.dispose()
    assert digest(tmp_path / "app.duckdb") == GOLDEN
