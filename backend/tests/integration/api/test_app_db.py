import base64
from typing import TYPE_CHECKING

import pytest

from support.client import client_of
from support.urls import REFUSED, SERVED, WINDOW_OFF
from val_scout.core.settings import RATE, Settings
from val_scout.export.leak.payload import Known, payload

if TYPE_CHECKING:
    from pathlib import Path

    from fastapi.testclient import TestClient

PW = "pw"
ECHO = "not-for-the-user-to-see"
LIMIT = 5


@pytest.fixture(scope="module")
def client(app_db: Path) -> TestClient:
    return client_of(app_db)


def test_answers_pass_the_json_leak_checks(client: TestClient, known: Known) -> None:
    for url in SERVED:
        response = client.get(url)
        assert response.status_code == 200, url
        assert payload("served", url, response.json(), known) == [], url


def test_refuses_with_a_reason(client: TestClient) -> None:
    for url, code in (REFUSED | WINDOW_OFF).items():
        response = client.get(url)
        assert response.status_code == code, url
        assert response.json()["code"], url


def test_rate_limit(app_db: Path) -> None:
    c = client_of(app_db, rate_limit=LIMIT)
    codes = [c.get("/api/maps").status_code for _ in range(LIMIT + 1)]
    assert codes[:LIMIT] == [200] * LIMIT
    assert codes[LIMIT] == 429
    assert c.get("/api/maps").json() == {"code": "rate_limited", "params": {}}


def test_rate_limit_is_a_setting(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("VAL_SCOUT_RATE_LIMIT", raising=False)
    assert Settings.from_env().rate_limit == RATE == 1200
    monkeypatch.setenv("VAL_SCOUT_RATE_LIMIT", "12")
    assert Settings.from_env().rate_limit == 12


def test_the_schema_is_served(client: TestClient) -> None:
    assert client.get("/openapi.json").status_code == 200
    assert client.get("/docs").status_code == 200


def test_validation_errors_do_not_echo_the_input(client: TestClient) -> None:
    response = client.get(f"/api/teams/alpha/overview?window={ECHO * 5}")
    assert response.status_code == 422
    assert ECHO not in response.text
    assert set(response.json()) == {"code", "params"}


def test_password_gate(app_db2: Path) -> None:
    c = client_of(app_db2, password=PW)
    gated = c.get("/api/maps")
    assert gated.status_code == 401
    assert gated.json() == {"code": "unauthorized", "params": {}}
    ok = {"Authorization": "Basic " + base64.b64encode(f"x:{PW}".encode()).decode()}
    assert c.get("/api/maps", headers=ok).status_code == 200
    bad = {"Authorization": "Basic " + base64.b64encode(b"x:no").decode()}
    assert c.get("/api/maps", headers=bad).status_code == 401
    assert c.get("/api/health").status_code == 200  # the host's healthcheck has no password
    assert c.get("/api/health/").status_code == 401


def test_rate_limit_ignores_forwarded_headers_without_a_proxy_header(app_db: Path) -> None:
    c = client_of(app_db, rate_limit=LIMIT, client_ip_header=None)
    for i in range(LIMIT):
        forged = {"x-forwarded-for": f"198.51.100.{i}", "x-real-ip": f"192.0.2.{i}"}
        assert c.get("/api/maps", headers=forged).is_success
    assert c.get("/api/maps", headers={"x-real-ip": "203.0.113.1"}).status_code == 429


def test_rate_limit_uses_the_proxy_header(app_db: Path) -> None:
    c = client_of(app_db, rate_limit=LIMIT, client_ip_header="x-real-ip")
    for _ in range(LIMIT):
        assert c.get(
            "/api/maps", headers={"x-real-ip": "1.1.1.1", "x-forwarded-for": "198.51.100.1"}
        ).is_success
    assert (
        c.get(
            "/api/maps", headers={"x-real-ip": "1.1.1.1", "x-forwarded-for": "198.51.100.2"}
        ).status_code
        == 429
    )
    assert c.get("/api/maps", headers={"x-real-ip": "2.2.2.2"}).is_success


def test_rate_limit_evicts_oldest_client_without_clearing_others(
    app_db: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr("val_scout.api.guard.MAX_CLIENTS", 2)
    c = client_of(app_db, rate_limit=2, client_ip_header="x-real-ip")

    def hit(ip: str) -> int:
        return c.get("/api/maps", headers={"x-real-ip": ip}).status_code

    assert hit("1.1.1.1") == 200
    assert hit("2.2.2.2") == 200
    assert hit("1.1.1.1") == 200
    assert hit("3.3.3.3") == 200
    assert hit("1.1.1.1") == 429


def preflight(c: TestClient, origin: str) -> str | None:
    headers = {"Origin": origin, "Access-Control-Request-Method": "GET"}
    response = c.options("/api/maps", headers=headers)
    return response.headers.get("access-control-allow-origin")


def test_cors_without_listed_origins_allows_localhost_and_file_pages_only(app_db2: Path) -> None:
    c = client_of(app_db2, cors_origins=())
    hosted = client_of(app_db2, password=PW, cors_origins=())
    for origin in ("http://localhost:5173", "http://127.0.0.1:8000", "null"):
        assert preflight(c, origin) == origin
        assert preflight(hosted, origin) is None
    assert preflight(c, "https://evil.example") is None


def test_cors_listed_origins_only_and_preflight_before_the_gate(
    app_db: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("VAL_SCOUT_CORS_ORIGINS", " https://demo.example , https://b.example,")
    listed = Settings.from_env().cors_origins
    assert listed == ("https://demo.example", "https://b.example")
    c = client_of(app_db, password=PW, cors_origins=listed)
    assert preflight(c, "https://demo.example") == "https://demo.example"
    assert preflight(c, "http://localhost:5173") is None
    assert preflight(c, "null") is None
    monkeypatch.setenv("VAL_SCOUT_CORS_ORIGINS", "")
    assert Settings.from_env().cors_origins == ()


def test_plain_options_returns_a_structured_method_error(client: TestClient) -> None:
    response = client.options("/api/health")

    assert response.status_code == 405
    assert response.json() == {
        "code": "method_not_allowed",
        "params": {"method": "OPTIONS", "path": "/api/health"},
    }
