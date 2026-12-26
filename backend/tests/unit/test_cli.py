from typing import TYPE_CHECKING

import pytest

from val_scout import cli
from val_scout.cli import main
from val_scout.core.settings import REPO, Settings

if TYPE_CHECKING:
    from pathlib import Path


def test_serve_default_port() -> None:
    assert cli.parser().parse_args(["serve"]).port == 8200


def test_serve_without_data_exits(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    assert main(["serve", "--data", str(tmp_path / "missing.duckdb")]) == 1
    assert "export" in capsys.readouterr().err


@pytest.mark.parametrize("host", ["0.0.0.0", "::", "192.168.1.5"])  # noqa: S104
def test_serve_beyond_this_machine_needs_a_password(
    host: str, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.delenv("VAL_SCOUT_PASSWORD", raising=False)
    assert main(["serve", "--host", host]) == 1
    assert "VAL_SCOUT_PASSWORD" in capsys.readouterr().err
    monkeypatch.setenv("VAL_SCOUT_PASSWORD", "sky")
    assert main(["serve", "--host", host]) == 1  # no database in the tests
    assert "export" in capsys.readouterr().err


def test_default_paths_are_anchored_to_the_repo(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.chdir("/")
    settings = Settings.from_env()
    assert settings.build_db == REPO / ".cache" / "build.duckdb"
    assert (REPO / "pyproject.toml").is_file()


def test_mcp_reads_the_api_address_from_the_environment(monkeypatch: pytest.MonkeyPatch) -> None:
    assert cli.parser().parse_args(["mcp"]).api is None
    monkeypatch.setenv("VAL_SCOUT_API", "http://api:1")
    assert Settings.from_env().mcp_api == "http://api:1"


def test_open_access_has_no_title_choice_and_names_the_missing_key(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.delenv("VAL_SCOUT_KEY", raising=False)
    monkeypatch.setenv("GRID_OA_DIR", str(tmp_path))
    assert not hasattr(cli.parser().parse_args(["open-access", "status"]), "title")
    assert main(["open-access", "sync"]) == 1
    assert "VAL_SCOUT_KEY" in capsys.readouterr().err
    assert main(["open-access", "status", "--dir", str(tmp_path / "val")]) == 0
    assert '"states": 0' in capsys.readouterr().out
