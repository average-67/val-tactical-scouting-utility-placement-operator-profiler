import base64
from dataclasses import replace
from typing import Any

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from val_scout.api import guard
from val_scout.api.guard import HEADERS, WRONG_PASSWORDS, Guard
from val_scout.core.settings import Settings

GATE = "sky"
ASK = "/api/teams"


def client_of(**changes: Any) -> TestClient:
    app = FastAPI()

    @app.get("/{path:path}")
    def page(path: str) -> str:
        return path

    base = replace(Settings.from_env(), password=None, client_ip_header="x-real-ip")
    Guard(replace(base, **changes)).install(app)
    return TestClient(app)


def ask(client: TestClient, path: str = ASK, given: str | None = None, ip: str = "1") -> int:
    headers = {"x-real-ip": ip}
    if given is not None:
        headers["Authorization"] = "Basic " + base64.b64encode(f"any:{given}".encode()).decode()
    return client.get(path, headers=headers).status_code


def test_only_the_api_counts_toward_the_rate_limit() -> None:
    client = client_of(rate_limit=1)
    assert [ask(client, "/assets/app.js") for _ in range(3)] == [200, 200, 200]
    assert [ask(client), ask(client), ask(client, ip="2")] == [200, 429, 200]
    assert ask(client, "/") == 200


def test_ten_wrong_passwords_block_one_client_for_a_minute(monkeypatch: pytest.MonkeyPatch) -> None:
    now = 0.0
    monkeypatch.setattr(guard.time, "monotonic", lambda: now)
    client = client_of(password=GATE)
    assert {ask(client, given="no") for _ in range(WRONG_PASSWORDS)} == {401}
    assert ask(client, given=GATE) == 429  # the right one waits too, or guessing would go on
    assert ask(client, "/api/health") == 200
    assert ask(client, given=GATE, ip="2") == 200
    now = guard.WINDOW_S + 1
    assert ask(client, given=GATE) == 200


def test_a_browser_that_has_not_asked_yet_is_not_a_wrong_password() -> None:
    client = client_of(password=GATE)
    assert {ask(client) for _ in range(WRONG_PASSWORDS + 1)} == {401}
    assert ask(client, given=GATE) == 200


@pytest.mark.parametrize("header", ["Basic", "Basic %%%", "Bearer sky", "Basic c2t5"])
def test_a_header_without_the_password_is_refused(header: str) -> None:
    assert client_of(password=GATE).get(ASK, headers={"Authorization": header}).status_code == 401


def test_every_answer_carries_the_security_headers() -> None:
    client = client_of(password=GATE, rate_limit=1)
    answers = [client.get(ASK), client.get(ASK), client.get("/", auth=("any", GATE))]
    assert [a.status_code for a in answers] == [401, 429, 200]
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
    assert seen.full("c") is False  # any client's request drops the ones past their window
    assert list(vars(seen)["_times"]) == ["a"]


def test_the_table_of_clients_stays_small(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(guard, "MAX_CLIENTS", 2)
    client = client_of(rate_limit=1)
    # 1 is seen again before 3 comes, so 2 is the one forgotten
    assert [ask(client, ip=ip) for ip in "121312"] == [200, 200, 429, 200, 429, 200]
