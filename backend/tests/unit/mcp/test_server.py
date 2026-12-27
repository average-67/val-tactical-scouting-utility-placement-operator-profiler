import http.client
import io
import json
import urllib.error
from email.message import Message
from typing import TYPE_CHECKING, Any

from val_scout.core.settings import CONTRACT
from val_scout.mcp.output import Outputs
from val_scout.mcp.server import LEGACY, META, MODERN, ApiClient, Server, run
from val_scout.mcp.tools import BY_NAME, TOOLS

if TYPE_CHECKING:
    from typing import Self

    import pytest


class Reply(io.BytesIO):
    def __init__(self, status: int, body: bytes) -> None:
        super().__init__(body)
        self.status = status

    def __enter__(self) -> Self:
        return self


class FakeApi(ApiClient):
    def __init__(self) -> None:
        super().__init__("http://x")
        self.seen: list[tuple[str, dict[str, Any]]] = []
        self.answer: tuple[Any, bool] = ({"record": {"x": 1, "n": 2, "unit": "games"}}, True)

    def get(self, path: str, query: dict[str, Any]) -> tuple[Any, bool]:
        self.seen.append((path, query))
        return self.answer


def _call(server: Server, name: str, args: dict[str, Any] | None) -> dict[str, Any]:
    reply = server.handle(
        {
            "jsonrpc": "2.0",
            "id": 1,
            "method": "tools/call",
            "params": {"name": name, "arguments": args},
        }
    )
    assert reply is not None
    return reply


def test_initialize_lists_tools_and_ignores_notifications() -> None:
    server = Server(FakeApi())
    init = server.handle({"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {}})
    assert init is not None
    assert init["result"]["capabilities"] == {"tools": {}}
    assert server.handle({"jsonrpc": "2.0", "method": "notifications/initialized"}) is None
    listed = server.handle({"jsonrpc": "2.0", "id": 2, "method": "tools/list"})
    assert listed is not None
    assert [t["name"] for t in listed["result"]["tools"]] == [t.name for t in TOOLS]
    unknown = server.handle({"jsonrpc": "2.0", "id": 3, "method": "nope"})
    assert unknown is not None
    assert unknown["error"]["code"] == -32601


def test_a_call_is_one_get_with_the_team_in_the_path() -> None:
    api = FakeApi()
    reply = _call(Server(api), "get_history", {"team": "alpha", "opponent": "beta", "agent": None})
    assert api.seen == [("/api/teams/alpha/history", {"opponent": "beta"})]
    assert reply["result"]["isError"] is False
    assert json.loads(reply["result"]["content"][0]["text"])["record"]["n"] == 2


def test_a_series_call_quotes_every_path_argument() -> None:
    for name, endpoint in (("get_replay", "replay"), ("get_review", "review")):
        api = FakeApi()
        _call(
            Server(api),
            name,
            {"team": "alpha/beta", "series": "2025-01-02-alpha/beta"},
        )
        assert api.seen == [
            (
                f"/api/teams/alpha%2Fbeta/{endpoint}/2025-01-02-alpha%2Fbeta",
                {},
            )
        ]


def test_an_api_error_is_a_tool_error_with_its_code() -> None:
    api = FakeApi()
    api.answer = ({"code": "team_not_found", "params": {"team": "x"}}, False)
    reply = _call(Server(api), "get_players", {"team": "x"})
    assert reply["result"]["isError"] is True
    assert json.loads(reply["result"]["content"][0]["text"])["code"] == "team_not_found"


def test_a_missing_required_argument_and_an_unknown_tool() -> None:
    server = Server(FakeApi())
    missing = _call(server, "get_matchup", {"team": "alpha"})
    assert json.loads(missing["result"]["content"][0]["text"])["params"] == {
        "missing": ["opponent"]
    }
    assert _call(server, "nope", {})["error"]["code"] == -32602


def test_a_repeated_parameter_is_sent_once_a_value() -> None:
    api = FakeApi()
    _call(
        Server(api),
        "get_veto_plan",
        {"team": "alpha", "opponent": "beta", "gone": ["bind", "haven"]},
    )
    assert api.seen == [
        ("/api/teams/alpha/veto/plan", {"opponent": "beta", "gone": ["bind", "haven"]})
    ]


def test_the_client_encodes_a_repeated_parameter_as_a_repeated_key(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    urls: list[str] = []

    def fake_open(request: Any, **_: object) -> Reply:
        urls.append(request.full_url)
        return Reply(200, b"{}")

    monkeypatch.setattr("urllib.request.urlopen", fake_open)
    ApiClient("http://x/").get("/p", {"gone": ["a", "b"], "map": "lotus"})
    assert urls == ["http://x/p?gone=a&gone=b&map=lotus"]


def test_the_stdio_loop_answers_one_line_per_request() -> None:
    out = io.StringIO()
    lines = '{"jsonrpc":"2.0","id":1,"method":"ping"}\nnot json\n\n'
    Server(FakeApi()).serve(io.StringIO(lines), out)
    replies = [json.loads(line) for line in out.getvalue().splitlines()]
    assert replies[0]["result"] == {}
    assert replies[1]["error"]["code"] == -32700


def test_the_stdio_loop_reports_invalid_requests_and_keeps_serving() -> None:
    valid = {"jsonrpc": "2.0", "id": 2, "method": "tools/list"}
    invalid_requests = (
        ([], -32600, "invalid request"),
        ("x", -32600, "invalid request"),
        (3, -32600, "invalid request"),
        (
            {"jsonrpc": "2.0", "id": 1, "method": "tools/list", "params": []},
            -32602,
            "invalid params",
        ),
        (
            {
                "jsonrpc": "2.0",
                "id": 1,
                "method": "tools/call",
                "params": {"name": "get_history", "arguments": []},
            },
            -32602,
            "invalid params",
        ),
    )
    for invalid, code, message in invalid_requests:
        out = io.StringIO()
        lines = f"{json.dumps(invalid)}\n{json.dumps(valid)}\n"
        Server(FakeApi()).serve(io.StringIO(lines), out)
        replies = [json.loads(line) for line in out.getvalue().splitlines()]
        assert replies[0]["error"] == {"code": code, "message": message}
        assert replies[1]["result"]["tools"]


def test_null_params_and_arguments_count_as_none_given() -> None:
    server = Server(FakeApi())
    started = server.handle({"id": 1, "method": "initialize", "params": None})
    assert started is not None
    assert started["result"]
    assert _call(server, "list_teams", None)["result"]["isError"] is False


# every tool is an endpoint of the contract and every property one of its query parameters
def test_every_tool_matches_the_contract() -> None:
    paths = json.loads(CONTRACT.read_text())["paths"]
    for tool in TOOLS:
        get = paths[tool.path]["get"]
        declared = {p["name"] for p in get.get("parameters", []) if p["in"] in {"query", "path"}}
        query = {p["name"] for p in get.get("parameters", []) if p["in"] == "query"}
        required = {p["name"] for p in get.get("parameters", []) if p.get("required")}
        assert set(tool.properties) - {"team"} <= declared, tool.name
        assert query <= set(tool.properties), tool.name
        assert required <= set(tool.required), tool.name
    assert len(BY_NAME) == len(TOOLS)
    reads = {path for path, methods in paths.items() if "get" in methods}
    assert reads - {tool.path for tool in TOOLS} == {"/api/health"}


def test_a_body_that_is_not_json_answers_the_status_and_a_short_text(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    def refuse(request: Any, **_: object) -> Reply:
        raise urllib.error.HTTPError(
            request.full_url, 502, "Bad Gateway", Message(), io.BytesIO(b"<html>" + b"x" * 500)
        )

    monkeypatch.setattr("urllib.request.urlopen", refuse)
    body, ok = ApiClient("http://x").get("/p", {})
    assert ok is False
    assert body["code"] == "not_json"
    assert body["params"]["status"] == 502
    assert len(body["params"]["text"]) == 200

    monkeypatch.setattr("urllib.request.urlopen", lambda *_, **__: Reply(200, b"<html>ok"))
    body, ok = ApiClient("http://x").get("/p", {})
    assert ok is False
    assert body["params"] == {"status": 200, "text": "<html>ok"}


def test_an_answer_cut_off_half_way_does_not_stop_the_server(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    def cut_off(_request: Any, **_: object) -> Reply:
        half = b"[1,"
        raise http.client.IncompleteRead(half)

    monkeypatch.setattr("urllib.request.urlopen", cut_off)
    body, ok = ApiClient("http://x").get("/p", {})
    assert (ok, body["code"]) == (False, "api_unreachable")


def test_a_read_timeout_is_an_unreachable_api_error(monkeypatch: pytest.MonkeyPatch) -> None:
    def time_out(_request: Any, **_: object) -> Reply:
        error = TimeoutError("read timed out")
        raise error

    monkeypatch.setattr("urllib.request.urlopen", time_out)
    body, ok = ApiClient("http://x").get("/p", {})
    assert ok is False
    assert body == {
        "code": "api_unreachable",
        "params": {"url": "http://x", "reason": "read timed out"},
    }


def ask(server: Server, method: str, version: str | None = MODERN, **params: Any) -> dict[str, Any]:
    meta = {f"{META}protocolVersion": version, f"{META}clientCapabilities": {}}
    params |= {"_meta": meta} if version else {}
    reply = server.handle({"jsonrpc": "2.0", "id": 1, "method": method, "params": params})
    assert reply is not None
    return reply


def test_the_handshake_answers_a_version_the_server_knows() -> None:
    server = Server(FakeApi())
    for asked, given in ((LEGACY[-1], LEGACY[-1]), ("1999-01-01", LEGACY[0])):
        reply = ask(server, "initialize", None, protocolVersion=asked)
        assert reply["result"]["protocolVersion"] == given


def test_the_current_version_needs_no_handshake() -> None:
    server = Server(FakeApi())
    found = ask(server, "server/discover")["result"]
    assert found["supportedVersions"][0] == MODERN
    for method, params in (("tools/list", {}), ("tools/call", {"name": "list_teams"})):
        assert ask(server, method, **params)["result"]["resultType"] == "complete"
        assert "resultType" not in ask(server, method, None, **params)["result"]
    refused = ask(server, "tools/list", "1999-01-01")["error"]
    assert (refused["code"], refused["data"]["requested"]) == (-32022, "1999-01-01")


def test_every_tool_is_read_only_and_states_what_it_answers() -> None:
    for tool in ask(Server(FakeApi()), "tools/list")["result"]["tools"]:
        assert tool["annotations"] == {"readOnlyHint": True}
        output = tool["outputSchema"]
        assert output["type"] == "object", tool["name"]
        assert "#/components" not in json.dumps(output), tool["name"]
        for part in json.dumps(output).split("#/$defs/")[1:]:
            assert part.split('"')[0] in output["$defs"], tool["name"]
    assert "TeamEntry" in Outputs().of("/api/teams")["$defs"]


def test_an_answer_is_text_and_data_and_a_list_comes_as_items() -> None:
    api = FakeApi()
    api.answer = ([{"team": "alpha"}], True)
    result = _call(Server(api), "list_teams", {})["result"]
    assert result["structuredContent"] == {"items": [{"team": "alpha"}]}
    assert json.loads(result["content"][0]["text"]) == result["structuredContent"]
    api.answer = ({"code": "not_found", "params": {}}, False)
    assert "structuredContent" not in _call(Server(api), "list_teams", {})["result"]


def test_an_argument_the_tool_does_not_have_is_refused() -> None:
    api = FakeApi()
    result = _call(Server(api), "get_flags", {"team": "alpha", "sesaon": "2026"})["result"]
    assert result["isError"] is True
    assert json.loads(result["content"][0]["text"])["params"]["unknown"] == ["sesaon"]
    assert api.seen == []


def test_the_password_goes_only_to_this_machine_or_over_https(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setattr("sys.stdin", io.StringIO(""))
    assert run("http://app.example", "sky") == 1
    assert "sky" not in capsys.readouterr().err
    for base in ("https://app.example", "http://127.0.0.1:1", "http://localhost:1"):
        assert run(base, "sky") == 0
    assert run("http://app.example") == 0


def test_a_redirect_does_not_carry_the_password(monkeypatch: pytest.MonkeyPatch) -> None:
    sent: list[Any] = []

    def keep(request: Any, **_: object) -> Reply:
        sent.append(request)
        return Reply(200, b"{}")

    monkeypatch.setattr("urllib.request.urlopen", keep)
    ApiClient("http://x", "sky").get("/p", {})
    assert sent[0].unredirected_hdrs["Authorization"].startswith("Basic ")
    assert "Authorization" not in sent[0].headers
