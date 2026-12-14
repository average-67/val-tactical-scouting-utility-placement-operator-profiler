# `side`, `agent`, `ability` and `player` keep stored rows; a cut with no rows to keep is refused.
# The subsetting itself is tested on rows in tests/unit/services/test_cuts.py; the fixture league
# has no spots or cells, so the spots and the utility layer are checked for what they refuse.

from typing import TYPE_CHECKING

import pytest

from support import build_db, site_league
from support.client import client_of
from support.export_run import run_export
from val_scout.dao.engine import connect

if TYPE_CHECKING:
    from fastapi.testclient import TestClient

T = "/api/teams/tango"
LOTUS = {"map": "lotus", "window": "all"}
NOT_STORED = {"reason": "not_stored"}


@pytest.fixture(scope="module")
def client(tmp_path_factory: pytest.TempPathFactory) -> TestClient:
    root = tmp_path_factory.mktemp("row-cuts")
    build_db.write(root / "build.duckdb", site_league.tables()).dispose()
    build = connect(root / "build.duckdb", read_only=False)
    try:
        manifest = run_export(build, root / "app.duckdb")
    finally:
        build.dispose()
    assert manifest.issues == ()
    return client_of(root / "app.duckdb")


def refused(client: TestClient, path: str, **cut: str) -> dict:
    got = client.get(f"{T}/{path}", params=LOTUS | cut)
    assert got.status_code == 422, (path, cut)
    assert got.json()["code"] == "invalid_request"
    return got.json()["params"]


def test_spots_and_the_utility_layer_take_the_cuts(client: TestClient) -> None:
    for path in ("spots", "maps/utility"):
        for cut in ({"side": "attacker"}, {"agent": "sova"}, {"ability": "x"}):
            assert client.get(f"{T}/{path}", params=LOTUS | cut).status_code == 200, (path, cut)
    assert client.get(f"{T}/spots", params=LOTUS | {"player": "p"}).status_code == 200
    assert refused(client, "spots", side="middle")["field"].endswith("side")


def test_the_utility_layer_has_no_player_rows(client: TestClient) -> None:
    assert refused(client, "maps/utility", player="p") == {"field": "player"} | NOT_STORED


def test_the_operator_layer_is_cut_by_side_only(client: TestClient) -> None:
    whole = client.get(f"{T}/maps/operator", params=LOTUS).json()
    assert whole["windows"]
    attack = client.get(f"{T}/maps/operator", params=LOTUS | {"side": "attacker"}).json()
    assert (attack["windows"], attack["league"]) == ([], [])
    defend = client.get(f"{T}/maps/operator", params=LOTUS | {"side": "defender"}).json()
    assert defend["windows"] == whole["windows"]
    for cut in ("agent", "ability", "player"):
        assert refused(client, "maps/operator", **{cut: "x"}) == {"field": cut} | NOT_STORED


def test_the_operator_is_cut_by_agent_only(client: TestClient) -> None:
    whole = client.get(f"{T}/operator", params={"window": "all"}).json()
    agent = whole["by_agent"][0]["agent"]
    got = client.get(f"{T}/operator", params={"window": "all", "agent": agent}).json()
    assert got["by_agent"] == [a for a in whole["by_agent"] if a["agent"] == agent]
    assert got | {"by_agent": whole["by_agent"]} == whole
    for cut in ("side", "player", "ability"):
        found = client.get(f"{T}/operator", params={"window": "all", cut: "attacker"})
        assert found.status_code == 422
        assert found.json()["params"] == {"field": cut} | NOT_STORED


def test_the_site_read_is_of_attackers(client: TestClient) -> None:
    whole = client.get(f"{T}/maps/site-read", params=LOTUS).json()
    assert whole["cells"]
    same = client.get(f"{T}/maps/site-read", params=LOTUS | {"side": "attacker"}).json()
    assert same == whole
    other = client.get(f"{T}/maps/site-read", params=LOTUS | {"side": "defender"}).json()
    assert (other["cells"], other["league"]) == ([], [])
    assert refused(client, "maps/site-read", player="p") == {"field": "player"} | NOT_STORED
