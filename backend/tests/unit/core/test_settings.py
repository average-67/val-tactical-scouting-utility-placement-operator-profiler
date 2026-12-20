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


def test_open_access_folder_is_this_games_under_the_root(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.delenv("GRID_OA_DIR", raising=False)
    found = settings.Settings.from_env().open_access_dir
    assert found == settings.REPO.parent / "grid-open-access" / "val"
    monkeypatch.setenv("GRID_OA_DIR", str(tmp_path))
    assert settings.Settings.from_env().open_access_dir == tmp_path / "val"


def test_the_open_access_key_comes_from_the_environment_and_stays_out_of_the_repr(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("VAL_SCOUT_KEY", "secret")
    found = settings.Settings.from_env()
    assert found.open_access_keys == {"val": "secret"}
    assert "secret" not in repr(found)
    monkeypatch.delenv("VAL_SCOUT_KEY")
    assert settings.Settings.from_env().open_access_keys == {"val": None}


def test_the_sources_come_from_the_environment_and_default_to_grid(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.delenv("VAL_SCOUT_SOURCES", raising=False)
    assert settings.Settings.from_env().sources == ("grid",)
    monkeypatch.setenv("VAL_SCOUT_SOURCES", "grid, open_access")
    assert settings.Settings.from_env().sources == ("grid", "open_access")


def test_the_scope_has_defaults_and_the_quick_preset(monkeypatch: pytest.MonkeyPatch) -> None:
    for name in ("VAL_SCOUT_SINCE", "VAL_SCOUT_PAGE_EVENTS", "VAL_SCOUT_QUICK"):
        monkeypatch.delenv(name, raising=False)
    found = settings.Settings.from_env()
    assert found.since == settings.SINCE
    assert "VCT EMEA" in found.page_events
    monkeypatch.setenv("VAL_SCOUT_SINCE", "")
    monkeypatch.setenv("VAL_SCOUT_PAGE_EVENTS", "")
    found = settings.Settings.from_env()
    assert (found.since, found.page_events) == (None, ())
    monkeypatch.setenv("VAL_SCOUT_QUICK", "1")
    found = settings.Settings.from_env()
    assert found.since is not None
    assert found.page_events == settings.C9_EVENTS
