import base64
import json
import string
import sys
import urllib.error
import urllib.parse
import urllib.request
from typing import IO, Any

from val_scout.core.game import NAME
from val_scout.mcp.tools import BY_NAME, TOOLS

PROTOCOL = "2025-06-18"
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
                body = self._body(response.status, response.read())
                return body, not (isinstance(body, dict) and body.get("code") == "not_json")
        except urllib.error.HTTPError as error:
            return self._body(error.code, error.read()), False
        except (urllib.error.URLError, TimeoutError) as error:
            reason = error.reason if isinstance(error, urllib.error.URLError) else error
            return {
                "code": "api_unreachable",
                "params": {"url": self.base, "reason": str(reason)},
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
        if not isinstance(message, dict):
            return self._error(None, -32600, "invalid request")
        params = message.get("params")
        if not isinstance(params, dict | None):
            return self._error(message.get("id"), -32602, "invalid params")
        method, ident = message.get("method"), message.get("id")
        if ident is None:
            return None
        if method == "initialize":
            result = self._initialize(params or {})
        elif method == "ping":
            result = {}
        elif method == "tools/list":
            result = {"tools": [t.schema() for t in TOOLS]}
        elif method == "tools/call":
            return self._call(ident, params or {})
        else:
            return self._error(ident, -32601, "not found")
        return self._ok(ident, result)

    @staticmethod
    def _ok(ident: object, result: Message) -> Message:
        return {"jsonrpc": "2.0", "id": ident, "result": result}

    @staticmethod
    def _error(ident: object, code: int, message: str) -> Message:
        return {"jsonrpc": "2.0", "id": ident, "error": {"code": code, "message": message}}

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
            return self._error(ident, -32602, "unknown tool")
        args = params.get("arguments")
        if not isinstance(args, dict | None):
            return self._error(ident, -32602, "invalid params")
        args = args or {}
        if missing := [k for k in tool.required if k not in args]:
            body, ok = {"code": "invalid_request", "params": {"missing": missing}}, False
        else:
            path_args = {
                field: urllib.parse.quote(str(args[field]), safe="")
                for _, field, _, _ in string.Formatter().parse(tool.path)
                if field is not None
            }
            path = tool.path.format(**path_args)
            query = {k: v for k, v in args.items() if k not in path_args and v is not None}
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
                answer = self._error(None, -32700, "parse")
            if answer is not None:
                sink.write(json.dumps(answer) + "\n")
                sink.flush()


def run(base: str, password: str | None = None) -> int:
    Server(ApiClient(base, password)).serve(sys.stdin, sys.stdout)
    return 0
