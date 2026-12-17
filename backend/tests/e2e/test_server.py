# The real server (uvicorn, as `val-scout serve`) over the exported fixture app database, called
# over HTTP.


import json
from typing import TYPE_CHECKING

import httpx2 as httpx
import pytest

from support.server import CONTRACT, server
from support.urls import FEATURE_URLS, REFUSED, SERVED
from support.urls import URLS as CATALOG_URLS
from val_scout.export.leak.payload import Known, payload
from val_scout.mcp.server import ApiClient, Server

if TYPE_CHECKING:
    from collections.abc import Iterator
    from pathlib import Path

URLS = CATALOG_URLS + FEATURE_URLS


@pytest.fixture(scope="module")
def web(app_db: Path) -> Iterator[httpx.Client]:
    with server(app_db, "1") as url, httpx.Client(base_url=url, timeout=30) as client:
        yield client


def resolve(schema: dict, spec: dict) -> dict:
    while "$ref" in schema:
        schema = spec["components"]["schemas"][schema["$ref"].rsplit("/", 1)[1]]
    return schema


def test_every_endpoint_answers_in_the_contract_shape(web: httpx.Client) -> None:
    spec = json.loads(CONTRACT.read_text())
    for url in URLS:
        response = web.get(url)
        assert response.status_code == 200, url
        template = "/" + url.split("?")[0].strip("/")
        for name in ("alpha", "beta", "lotus"):
            template = template.replace(f"/{name}", "/{}")
        operation = next(
            op["get"]
            for path, op in spec["paths"].items()
            if path.replace("{team}", "{}").replace("{map_name}", "{}") == template
        )
        schema = resolve(
            operation["responses"]["200"]["content"]["application/json"]["schema"], spec
        )
        body = response.json()
        if schema["type"] == "array":
            assert isinstance(body, list), url
            continue
        assert set(schema["properties"]) <= set(body), url
        assert set(body) <= set(schema["properties"]), url


def test_the_demo_page_loads_at_the_root(web: httpx.Client) -> None:
    page = web.get("/")
    assert page.status_code == 200
    assert "Opponent scouting" in page.text


def test_the_live_schema_is_the_committed_contract(web: httpx.Client) -> None:
    assert web.get("/openapi.json").json() == json.loads(CONTRACT.read_text())


def test_errors_are_status_codes_not_crashes(web: httpx.Client) -> None:
    assert web.get("/api/teams/nope/overview").status_code == 404
    assert web.get("/api/teams/alpha/habits?map=atlantis").status_code == 404
    assert web.get("/api/teams/alpha/spots").status_code == 422  # a map view needs a map
    assert web.get("/api/teams/alpha/matchup").status_code == 422  # a matchup needs an opponent
    assert web.get(f"/api/teams/{'x' * 41}/overview").status_code == 422


def test_every_route_answers_and_passes_the_json_leak_checks(
    web: httpx.Client, known: Known
) -> None:
    for url in SERVED:
        response = web.get(url)
        assert response.status_code == 200, url
        assert payload("served", url, response.json(), known) == [], url


def test_what_the_app_refuses_answers_404_or_422_with_a_reason(web: httpx.Client) -> None:
    for url, code in REFUSED.items():
        response = web.get(url)
        assert response.status_code == code, url
        assert response.json()["code"], url


def test_answers_repeat_and_do_not_depend_on_the_hash_seed(web: httpx.Client, app_db: Path) -> None:
    first = {url: web.get(url).json() for url in URLS}
    assert first == {url: web.get(url).json() for url in URLS}
    for seed in ("2", "3"):
        with server(app_db, seed) as url, httpx.Client(base_url=url, timeout=30) as other:
            assert first == {u: other.get(u).json() for u in URLS}, seed


def test_the_password_gate_over_http(app_db: Path) -> None:
    with server(app_db, "1", "pw") as url, httpx.Client(base_url=url, timeout=30) as c:
        assert c.get("/api/maps").status_code == 401
        assert c.get("/api/maps", auth=("anyone", "pw")).status_code == 200


def test_the_mcp_server_reads_the_live_api(app_db: Path) -> None:
    with server(app_db, "1") as url:
        mcp = Server(ApiClient(url))
        calls = (
            ("list_teams", {}),
            ("get_history", {"team": "alpha", "opponent": "beta"}),
            ("get_veto_plan", {"team": "alpha", "opponent": "beta", "gone": ["lotus"]}),
        )
        for index, (name, args) in enumerate(calls):
            reply = mcp.handle(
                {
                    "jsonrpc": "2.0",
                    "id": index,
                    "method": "tools/call",
                    "params": {"name": name, "arguments": args},
                }
            )
            assert reply is not None
            assert reply["result"]["isError"] is False, name
