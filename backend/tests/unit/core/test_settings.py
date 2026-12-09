import importlib.util
import shutil
from typing import TYPE_CHECKING

from val_scout.core import settings

if TYPE_CHECKING:
    from pathlib import Path

    import pytest


def test_the_app_database_is_backend_data_whatever_the_cwd(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.chdir(tmp_path)
    assert settings.APP_DB == settings.REPO / "backend" / "data" / "app.duckdb"
    assert settings.APP_DB.is_absolute()


# Vercel's project root is backend/: the same file sits at <root>/src/val_scout/core/settings.py
def test_the_app_database_is_inside_a_bundle_laid_out_like_vercel(tmp_path: Path) -> None:
    placed = tmp_path / "var" / "task" / "src" / "val_scout" / "core" / "settings.py"
    placed.parent.mkdir(parents=True)
    shutil.copy(settings.__file__, placed)
    spec = importlib.util.spec_from_file_location("bundled_settings", placed)
    assert spec is not None
    assert spec.loader is not None
    bundled = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(bundled)
    assert tmp_path / "var" / "task" / "data" / "app.duckdb" == bundled.APP_DB
