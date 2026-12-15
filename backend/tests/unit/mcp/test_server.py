import io
import json
from typing import TYPE_CHECKING, Any

from val_scout.core.settings import CONTRACT
from val_scout.mcp.server import ApiClient, Server
from val_scout.mcp.tools import BY_NAME, TOOLS

if TYPE_CHECKING:
    import pytest


class FakeApi(ApiClient):
    def __init__(self) -> None:
        super().__init__("http://x")
        self.seen: list[tuple[str, dict[str, Any]]] = []
        self.answer: tuple[Any, bool] = ({"record": {"x": 1, "n": 2, "unit": "games"}}, True)

    def get(self, path: str, query: dict[str, Any]) -> tuple[Any, bool]:
        self.seen.append((path, query))
        return self.answer


def _call(server: Server, name: str, args: dict[str, Any]) -> dict[str, Any]:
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

    def fake_open(request: Any, **_: object) -> io.StringIO:
        urls.append(request.full_url)
        return io.StringIO("{}")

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


# every tool is an endpoint of the contract and every property one of its query parameters
def test_every_tool_matches_the_contract() -> None:
    paths = json.loads(CONTRACT.read_text())["paths"]
    for tool in TOOLS:
        get = paths[tool.path]["get"]
        declared = {p["name"] for p in get.get("parameters", []) if p["in"] == "query"}
        required = {p["name"] for p in get.get("parameters", []) if p.get("required")}
        assert set(tool.properties) - {"team"} <= declared, tool.name
        assert required <= set(tool.required), tool.name
    assert len(BY_NAME) == len(TOOLS)
