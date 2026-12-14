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
