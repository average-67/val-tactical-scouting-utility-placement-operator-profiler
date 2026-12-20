from typing import TYPE_CHECKING

from support.client import client_of

if TYPE_CHECKING:
    from pathlib import Path

    import pytest


def test_teams_name_their_logo_and_the_host_serves_it(app_db2: Path, tmp_path: Path) -> None:
    (tmp_path / "alpha.png").write_bytes(b"png")
    client = client_of(app_db2, logos_dir=tmp_path)
    teams = {t["slug"]: t for t in client.get("/api/teams").json()}
    assert teams["alpha"]["logo"] == "/logos/alpha.png"
    assert teams["beta"]["logo"] is None
    assert client.get("/logos/alpha.png").content == b"png"


def test_without_a_logo_folder_nothing_is_served(app_db2: Path, tmp_path: Path) -> None:
    client = client_of(app_db2, logos_dir=tmp_path / "none")
    assert all(t["logo"] is None for t in client.get("/api/teams").json())
    assert client.get("/logos/alpha.png").status_code == 404


def test_players_carry_their_source(app_db2: Path, tmp_path: Path) -> None:
    body = client_of(app_db2, logos_dir=tmp_path).get("/api/players").json()
    assert "CC BY-SA" in body["source"]
    assert body["players"]
    assert not {"ru", "by"} & {p["country"] for p in body["players"].values()}


def test_one_setting_marks_the_team_that_is_us(
    app_db2: Path, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr("val_scout.dao.catalog.US", "alpha")
    client = client_of(app_db2, logos_dir=tmp_path)
    assert {t["slug"] for t in client.get("/api/teams").json() if t["us"]} == {"alpha"}
