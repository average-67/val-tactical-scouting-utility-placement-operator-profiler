from typing import TYPE_CHECKING

import pytest

from support.client import client_of
from val_scout.core.settings import Settings

if TYPE_CHECKING:
    from pathlib import Path

    from fastapi.testclient import TestClient


@pytest.fixture
def client(app_db2: Path, tmp_path: Path) -> TestClient:
    page = tmp_path / "demo"
    page.mkdir()
    (page / "index.html").write_text("<html><body>demo</body></html>")
    return client_of(app_db2, demo_dir=page)


def test_demo_served_at_root(client: TestClient) -> None:
    r = client.get("/")
    assert r.status_code == 200
    assert "<html" in r.text.lower()


def test_api_wins_over_static(client: TestClient) -> None:
    assert client.get("/api/nope").json()["code"] == "not_found"  # JSON, not the page
    assert isinstance(client.get("/api/teams").json(), list)


def test_no_demo_without_a_folder(app_db2: Path) -> None:
    assert client_of(app_db2, demo_dir=None).get("/").status_code == 404


def test_no_demo_on_vercel(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("VERCEL", raising=False)
    assert Settings.from_env().demo_dir is not None
    monkeypatch.setenv("VERCEL", "1")
    assert Settings.from_env().demo_dir is None


def test_demo_folder_does_not_depend_on_the_cwd(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.delenv("VERCEL", raising=False)
    monkeypatch.chdir(tmp_path)
    assert Settings.from_env().demo_dir is not None
