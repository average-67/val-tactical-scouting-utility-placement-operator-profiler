from typing import TYPE_CHECKING

import pytest

from support.client import client_of

if TYPE_CHECKING:
    from pathlib import Path

    from fastapi.testclient import TestClient


@pytest.fixture
def client(app_db2: Path, tmp_path: Path) -> TestClient:
    page = tmp_path / "web"
    page.mkdir()
    (page / "index.html").write_text("<html><body>app</body></html>")
    return client_of(app_db2, web_dir=page)


def test_web_app_served_at_root(client: TestClient) -> None:
    r = client.get("/")
    assert r.status_code == 200
    assert "<html" in r.text.lower()


def test_api_wins_over_static(client: TestClient) -> None:
    assert client.get("/api/nope").json()["code"] == "not_found"  # JSON, not the page
    assert isinstance(client.get("/api/teams").json(), list)


def test_no_web_app_without_a_build(app_db2: Path) -> None:
    assert client_of(app_db2, web_dir=None).get("/").status_code == 404
