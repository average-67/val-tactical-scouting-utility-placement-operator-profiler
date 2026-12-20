from typing import Annotated

from fastapi import FastAPI, Query
from fastapi.testclient import TestClient

from val_scout.api.cache import AnswerCache


def app_of(size: int) -> tuple[TestClient, list[str]]:
    app = FastAPI()
    calls: list[str] = []

    @app.get("/api/one/{name}")
    def one(name: str, a: int = 0) -> dict[str, int]:
        calls.append(name)
        return {"a": a}

    @app.get("/api/maps")
    def maps(map_: Annotated[str, Query(alias="map")]) -> dict[str, str]:
        calls.append(map_)
        return {"map": map_}

    @app.get("/api/missing")
    def missing() -> None:
        calls.append("missing")
        raise RuntimeError

    app.middleware("http")(AnswerCache(size))
    return TestClient(app, raise_server_exceptions=False), calls


def test_a_parameter_the_route_ignores_makes_no_new_entry() -> None:
    client, calls = app_of(8)
    assert client.get("/api/one/x?a=1").json() == {"a": 1}
    assert client.get("/api/one/x?a=1&junk=1").json() == {"a": 1}
    assert client.get("/api/one/x?junk=2&a=1").json() == {"a": 1}
    assert client.get("/api/one/x?a=2").json() == {"a": 2}
    assert calls == ["x", "x"]


def test_repeated_query_values_keep_their_request_order() -> None:
    client, calls = app_of(8)
    assert client.get("/api/maps?map=alpha&map=beta").json() == {"map": "beta"}
    assert client.get("/api/maps?map=beta&map=alpha").json() == {"map": "alpha"}
    assert calls == ["beta", "alpha"]


def test_the_least_recently_used_answer_goes_first() -> None:
    client, calls = app_of(2)
    for name in ("x", "y", "x", "z", "x", "y"):
        client.get(f"/api/one/{name}")
    # x kept alive by its reuse, y evicted by z, then y comes back
    assert calls == ["x", "y", "z", "y"]


def test_an_error_or_an_unknown_path_is_never_kept() -> None:
    client, calls = app_of(8)
    assert client.get("/api/missing").status_code == 500
    assert client.get("/api/missing").status_code == 500
    assert client.get("/api/nowhere").status_code == 404
    assert calls == ["missing", "missing"]


def test_a_filter_the_route_does_not_take_is_never_answered_from_memory() -> None:
    client, calls = app_of(8)
    assert client.get("/api/one/x?a=1").status_code == 200
    assert client.get("/api/one/x?a=1&side=attacker").status_code == 200
    assert calls == ["x", "x"]
