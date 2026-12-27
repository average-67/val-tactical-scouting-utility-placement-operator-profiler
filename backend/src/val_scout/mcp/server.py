import base64
import http.client
import json
import string
import sys
import urllib.error
import urllib.parse
import urllib.request
from typing import IO, Any

from val_scout.core.game import NAME
from val_scout.core.settings import LOOPBACK
from val_scout.mcp.output import Outputs
from val_scout.mcp.tools import BY_NAME, TOOLS

# the current revision names its version in each request; the older ones open with `initialize`
MODERN = "2026-07-28"
LEGACY = ("2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05")
META = "io.modelcontextprotocol/"
CACHE = {"ttlMs": 3_600_000, "cacheScope": "public"}  # the tools change only with the code
TIMEOUT = 30

type Message = dict[str, Any]


class ApiClient:
    def __init__(self, base: str, password: str | None = None) -> None:
        self.base = base.rstrip("/")
        token = base64.b64encode(f":{password}".encode()).decode()
        self.password = f"Basic {token}" if password else None

    def get(self, path: str, query: dict[str, Any]) -> tuple[Any, bool]:
        url = f"{self.base}{path}"
        if query:
            url += "?" + urllib.parse.urlencode(query, doseq=True)
        request = urllib.request.Request(url, headers={"Accept": "application/json"})  # noqa: S310
        if self.password:  # not sent on to the address of a redirect
            request.add_unredirected_header("Authorization", self.password)
        try:
            try:
                with urllib.request.urlopen(request, timeout=TIMEOUT) as response:  # noqa: S310
                    body = self._body(response.status, response.read())
                    return body, not (isinstance(body, dict) and body.get("code") == "not_json")
            except urllib.error.HTTPError as error:
                return self._body(error.code, error.read()), False
        # an answer cut off half way is no OSError
        except (OSError, http.client.HTTPException) as error:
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
        outputs = Outputs()
        self.tools = [{**t.schema(), "outputSchema": outputs.of(t.path)} for t in TOOLS]

    def handle(self, message: Message) -> Message | None:
        if not isinstance(message, dict):
            return self._error(None, -32600, "invalid request")
        params = message.get("params")
        if not isinstance(params, dict | None):
            return self._error(message.get("id"), -32602, "invalid params")
        method, ident = message.get("method"), message.get("id")
        if ident is None:
            return None
        params = params or {}
        meta = params.get("_meta")
        version = meta.get(f"{META}protocolVersion") if isinstance(meta, dict) else None
        if version not in (None, MODERN):
            answer = self._error(ident, -32022, "Unsupported protocol version")
            answer["error"]["data"] = {"supported": [MODERN, *LEGACY], "requested": version}
            return answer
        answer = self._answer(ident, method, params)
        if version and "result" in answer:
            answer["result"]["resultType"] = "complete"
        return answer

    def _answer(self, ident: object, method: object, params: Message) -> Message:
        if method == "initialize":
            return self._ok(ident, self._initialize(params))
        if method == "server/discover":
            return self._ok(ident, self._discover())
        if method == "ping":
            return self._ok(ident, {})
        if method == "tools/list":
            return self._ok(ident, {"tools": self.tools, **CACHE})
        if method == "tools/call":
            return self._call(ident, params)
        return self._error(ident, -32601, "not found")

    @staticmethod
    def _ok(ident: object, result: Message) -> Message:
        return {"jsonrpc": "2.0", "id": ident, "result": result}

    @staticmethod
    def _error(ident: object, code: int, message: str) -> Message:
        return {"jsonrpc": "2.0", "id": ident, "error": {"code": code, "message": message}}

    @staticmethod
    def _initialize(params: Message) -> Message:
        asked = params.get("protocolVersion")
        return {
            "protocolVersion": asked if asked in LEGACY else LEGACY[0],
            "capabilities": {"tools": {}},
            "serverInfo": {"name": NAME, "version": "1"},
        }

    @staticmethod
    def _discover() -> Message:
        return {
            "supportedVersions": [MODERN, *LEGACY],
            "capabilities": {"tools": {}},
            "_meta": {f"{META}serverInfo": {"name": NAME, "version": "1"}},
            **CACHE,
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
        elif unknown := sorted(args.keys() - tool.properties.keys()):
            known = {"unknown": unknown, "known": list(tool.properties)}
            body, ok = {"code": "invalid_request", "params": known}, False
        else:
            path_args = {
                field: urllib.parse.quote(str(args[field]), safe="")
                for _, field, _, _ in string.Formatter().parse(tool.path)
                if field is not None
            }
            path = tool.path.format(**path_args)
            query = {k: v for k, v in args.items() if k not in path_args and v is not None}
            body, ok = self.client.get(path, query)
            if isinstance(body, list):
                body = {"items": body}
        result: Message = {
            "content": [{"type": "text", "text": json.dumps(body)}],
            "isError": not ok,
        }
        if ok:
            result["structuredContent"] = body
        return self._ok(ident, result)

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
    url = urllib.parse.urlsplit(base)
    if password and url.scheme != "https" and url.hostname not in LOOPBACK:
        sys.stderr.write(f"{base} would get the password unencrypted: use https\n")
        return 1
    Server(ApiClient(base, password)).serve(sys.stdin, sys.stdout)
    return 0
