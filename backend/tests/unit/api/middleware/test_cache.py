from types import SimpleNamespace

from fastapi import FastAPI
from fastapi.testclient import TestClient

from val_scout.api.middleware.cache import AnswerCache


def app_of(size: int) -> tuple[TestClient, list[str]]:
    app = FastAPI()
    app.state.live = SimpleNamespace(current=SimpleNamespace(bodies={}))
    calls: list[str] = []

    @app.get("/api/one/{name}")
    def one(name: str, a: int = 0) -> dict[str, int]:
        calls.append(name)
        return {"a": a}

    @app.get("/api/side")
    def get_side(side: str) -> dict[str, str]:
        calls.append(side)
        return {"side": side}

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


def test_repeated_query_values_keep_their_order_in_the_cache_key() -> None:
    client, calls = app_of(8)

    assert client.get("/api/side?side=red&side=blue").json() == {"side": "blue"}
    assert client.get("/api/side?side=blue&side=red").json() == {"side": "red"}
    assert calls == ["blue", "red"]


def test_the_least_recently_used_answer_goes_first() -> None:
    client, calls = app_of(2)
    for name in ("x", "y", "x", "z", "x", "y"):
        client.get(f"/api/one/{name}")
    assert calls == ["x", "y", "z", "y"]


def test_an_error_or_an_unknown_path_is_never_kept() -> None:
    client, calls = app_of(8)
    assert client.get("/api/missing").status_code == 500
    assert client.get("/api/missing").status_code == 500
    assert client.get("/api/nowhere").status_code == 404
    assert calls == ["missing", "missing"]
