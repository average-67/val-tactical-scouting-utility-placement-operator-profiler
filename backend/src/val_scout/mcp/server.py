import base64
import json
import sys
import urllib.error
import urllib.parse
import urllib.request
from typing import IO, Any

from val_scout.mcp.tools import BY_NAME, TOOLS

PROTOCOL = "2025-06-18"
NAME = "val-scout"
TIMEOUT = 30

type Message = dict[str, Any]


class ApiClient:
    def __init__(self, base: str, password: str | None = None) -> None:
        self.base = base.rstrip("/")
        self.headers = {"Accept": "application/json"}
        if password:
            token = base64.b64encode(f":{password}".encode()).decode()
            self.headers["Authorization"] = f"Basic {token}"

    def get(self, path: str, query: dict[str, Any]) -> tuple[Any, bool]:
        url = f"{self.base}{path}"
        if query:
            url += "?" + urllib.parse.urlencode(query, doseq=True)
        request = urllib.request.Request(url, headers=self.headers)  # noqa: S310
        try:
            with urllib.request.urlopen(request, timeout=TIMEOUT) as response:  # noqa: S310
                return self._body(response.status, response.read()), True
        except urllib.error.HTTPError as error:
            return self._body(error.code, error.read()), False
        except urllib.error.URLError as error:
            return {
                "code": "api_unreachable",
                "params": {"url": self.base, "reason": str(error.reason)},
            }, False

    # an HTML error page or a proxy's text is not JSON: answer its status and the start of it
    @staticmethod
    def _body(status: int, raw: bytes) -> Any:  # noqa: ANN401
        try:
            return json.loads(raw)
        except ValueError:
            text = raw.decode("utf-8", "replace").strip()
            return {"code": "not_json", "params": {"status": status, "text": text[:200]}}


class Server:
    def __init__(self, client: ApiClient) -> None:
        self.client = client

    def handle(self, message: Message) -> Message | None:
        method, ident = message.get("method"), message.get("id")
        if ident is None:
            return None
        if method == "initialize":
            return self._ok(ident, self._initialize(message.get("params") or {}))
        if method == "ping":
            return self._ok(ident, {})
        if method == "tools/list":
            return self._ok(ident, {"tools": [t.schema() for t in TOOLS]})
        if method == "tools/call":
            return self._call(ident, message.get("params") or {})
        return {"jsonrpc": "2.0", "id": ident, "error": {"code": -32601, "message": "not found"}}

    @staticmethod
    def _ok(ident: object, result: Message) -> Message:
        return {"jsonrpc": "2.0", "id": ident, "result": result}

    @staticmethod
    def _initialize(params: Message) -> Message:
        return {
            "protocolVersion": params.get("protocolVersion") or PROTOCOL,
            "capabilities": {"tools": {}},
            "serverInfo": {"name": NAME, "version": "1"},
        }

    def _call(self, ident: object, params: Message) -> Message:
        tool = BY_NAME.get(str(params.get("name")))
        if tool is None:
            return {
                "jsonrpc": "2.0",
                "id": ident,
                "error": {"code": -32602, "message": "unknown tool"},
            }
        args = params.get("arguments") or {}
        if missing := [k for k in tool.required if k not in args]:
            body, ok = {"code": "invalid_request", "params": {"missing": missing}}, False
        else:
            path = tool.path.format(team=urllib.parse.quote(str(args.get("team", "")), safe=""))
            query = {k: v for k, v in args.items() if k != "team" and v is not None}
            body, ok = self.client.get(path, query)
        return self._ok(
            ident,
            {"content": [{"type": "text", "text": json.dumps(body)}], "isError": not ok},
        )

    def serve(self, source: IO[str], sink: IO[str]) -> None:
        for line in source:
            if not line.strip():
                continue
            try:
                answer = self.handle(json.loads(line))
            except json.JSONDecodeError:
                answer = {
                    "jsonrpc": "2.0",
                    "id": None,
                    "error": {"code": -32700, "message": "parse"},
                }
            if answer is not None:
                sink.write(json.dumps(answer) + "\n")
                sink.flush()


def run(base: str, password: str | None = None) -> int:
    Server(ApiClient(base, password)).serve(sys.stdin, sys.stdout)
    return 0
