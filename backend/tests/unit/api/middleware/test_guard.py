from dataclasses import replace
from typing import TYPE_CHECKING, Any

from fastapi import FastAPI
from fastapi.testclient import TestClient

from val_scout.api.middleware import guard
from val_scout.api.middleware.guard import HEADERS, Guard
from val_scout.core.game import REPLAYS
from val_scout.core.settings import Settings

if TYPE_CHECKING:
    import pytest

ASK = "/api/teams"


def client_of(**changes: Any) -> TestClient:
    app = FastAPI()

    @app.get("/{path:path}")
    def page(path: str) -> str:
        return path

    base = replace(Settings.from_env(), client_ip_header="x-real-ip")
    Guard(replace(base, **changes)).install(app)
    return TestClient(app)


def ask(client: TestClient, path: str = ASK, ip: str = "1") -> int:
    return client.get(path, headers={"x-real-ip": ip}).status_code


def test_only_the_api_counts_toward_the_rate_limit() -> None:
    client = client_of(rate_limit=1)
    assert [ask(client, "/assets/app.js") for _ in range(3)] == [200, 200, 200]
    assert [ask(client), ask(client), ask(client, ip="2")] == [200, 429, 200]
    assert ask(client, "/") == 200


def test_replays_have_a_lower_limit_of_their_own() -> None:
    client = client_of()
    replay = "/api/teams/a/matches/one/1"
    assert {ask(client, replay) for _ in range(REPLAYS)} == {200}
    assert [ask(client, replay), ask(client, replay, ip="2"), ask(client)] == [429, 200, 200]


def test_every_answer_carries_the_security_headers() -> None:
    client = client_of(rate_limit=1)
    answers = [client.get(ASK), client.get(ASK), client.get("/")]
    assert [a.status_code for a in answers] == [200, 429, 200]
    for answer in answers:
        assert {name: answer.headers[name] for name in HEADERS} == HEADERS


def test_an_address_is_forgotten_after_a_minute(monkeypatch: pytest.MonkeyPatch) -> None:
    now = 0.0
    monkeypatch.setattr(guard.time, "monotonic", lambda: now)
    seen = guard.Recent(limit=2)
    for client in ("a", "b", "a"):
        assert not seen.full(client)
        seen.add(client)
        now += guard.WINDOW_S * 0.6
    assert seen.full("c") is False
    assert list(vars(seen)["_times"]) == ["a"]


def test_the_table_of_clients_stays_small(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(guard, "MAX_CLIENTS", 2)
    client = client_of(rate_limit=1)
    assert [ask(client, ip=ip) for ip in "121312"] == [200, 200, 429, 200, 429, 200]
