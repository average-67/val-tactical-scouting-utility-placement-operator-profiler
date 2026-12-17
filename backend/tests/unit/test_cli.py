from typing import TYPE_CHECKING

from val_scout import cli
from val_scout.cli import main
from val_scout.core.settings import REPO, Settings

if TYPE_CHECKING:
    from pathlib import Path

    import pytest


def test_serve_default_port() -> None:
    assert cli.parser().parse_args(["serve"]).port == 8200


def test_serve_without_data_exits(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    assert main(["serve", "--data", str(tmp_path / "missing.duckdb")]) == 1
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
