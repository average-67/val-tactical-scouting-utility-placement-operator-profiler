from typing import TYPE_CHECKING

from val_scout.cli import main
from val_scout.core import settings

if TYPE_CHECKING:
    from pathlib import Path

    import pytest


def test_the_committed_contract_is_the_one_the_api_serves(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    for folder in (tmp_path, settings.REPO / "backend"):
        monkeypatch.chdir(folder)
        assert main(["openapi", "--check"]) == 0
