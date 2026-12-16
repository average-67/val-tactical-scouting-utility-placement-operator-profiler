from typing import TYPE_CHECKING

import pytest

from support import build_db, site_league
from support.client import client_of
from support.export_run import run_export
from val_scout.dao.engine import connect

if TYPE_CHECKING:
    from fastapi.testclient import TestClient

URL = "/api/teams/tango/maps/site-read"


@pytest.fixture(scope="module")
def client(tmp_path_factory: pytest.TempPathFactory) -> TestClient:
    root = tmp_path_factory.mktemp("site-route")
    build_db.write(root / "build.duckdb", site_league.tables()).dispose()
    build = connect(root / "build.duckdb", read_only=False)
    try:
        manifest = run_export(build, root / "app.duckdb")
    finally:
        build.dispose()
    assert manifest.issues == ()
    return client_of(root / "app.duckdb")


def test_the_read_is_served_with_its_counts_and_evidence(client: TestClient) -> None:
    body = client.get(URL, params={"map": "lotus", "window": "all"}).json()
    first = body["cells"][0]
    assert (first["by_s"], first["area"], first["rounds"]["x"], first["rounds"]["n"]) == (
        20,
        "East site",
        12,
        12,
    )
    assert first["hits"][0]["site"] == "East site"
    # the marker is the one the held-out test of /api/reference carries
    tests = {t["key"]: t["evidence"] for t in client.get("/api/reference").json()["tests"]}
    assert body["evidence"] == tests["site_read"]
    assert body["test"] == "site_read"
    assert body["scope"]["map"] == "lotus"
    assert body["league"][0]["area"] == "mixed"


def test_a_map_is_required_and_unknown_maps_are_refused(client: TestClient) -> None:
    assert client.get(URL, params={"window": "all"}).status_code == 422
    assert client.get(URL, params={"map": "atlantis"}).status_code == 404
    assert client.get(URL, params={"map": "ascent", "window": "all"}).status_code == 404


def test_the_other_team_has_the_mirror(client: TestClient) -> None:
    body = client.get(
        "/api/teams/oscar/maps/site-read", params={"map": "lotus", "window": "all"}
    ).json()
    assert body["cells"][0]["area"] == "mixed"
