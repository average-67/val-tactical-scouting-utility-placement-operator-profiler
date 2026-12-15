import hashlib
import json
from typing import TYPE_CHECKING

from support.export_run import run_export
from val_scout.dao.app import AppDao
from val_scout.dao.engine import connect

if TYPE_CHECKING:
    from pathlib import Path

# The digest changes only with a deliberate change of the export (`EXPORT_VERSION`): a refactor
# that moves code must leave every table of the synthetic export byte for byte as it was (the
# manifest too: it names the version, the data cut and the row counts).
GOLDEN = "7ef86407dd5678c87b012ab9ecdd5f1668bb6e2cf33a3acb6cb9ea5513d0c266"


def digest(app_path: Path) -> str:
    app = connect(app_path, read_only=True)
    try:
        tables = {
            name: sorted(json.dumps(dict(r), sort_keys=True, default=str) for r in found)
            for name, _, found in AppDao(app).rows()
        }
    finally:
        app.dispose()
    return hashlib.sha256(json.dumps(tables, sort_keys=True).encode()).hexdigest()


def test_the_synthetic_export_is_unchanged(shared_db3: Path, tmp_path: Path) -> None:
    engine = connect(shared_db3, read_only=True)
    try:
        assert run_export(engine, tmp_path / "app.duckdb", workers=1).findings == 0
    finally:
        engine.dispose()
    assert digest(tmp_path / "app.duckdb") == GOLDEN
