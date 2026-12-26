import json
from typing import Any

from val_scout.core.settings import CONTRACT

type Schema = dict[str, Any]

REF = "#/components/schemas/"


# an answer's type as the contract states it, so a client can write typed code against a tool
class Outputs:
    def __init__(self) -> None:
        spec = json.loads(CONTRACT.read_text())
        self._paths = spec["paths"]
        self._schemas = spec["components"]["schemas"]

    def of(self, path: str) -> Schema:
        answer = self._paths[path]["get"]["responses"]["200"]
        schema = answer["content"]["application/json"]["schema"]
        if "$ref" in schema:
            schema = self._schemas[schema["$ref"].removeprefix(REF)]
        else:  # a list: clients before 2026-07-28 take only an object
            schema = {"type": "object", "properties": {"items": schema}, "required": ["items"]}
        used: Schema = {}
        self._collect(schema, used)
        return json.loads(json.dumps({**schema, "$defs": used}).replace(REF, "#/$defs/"))

    def _collect(self, node: object, used: Schema) -> None:
        if isinstance(node, dict):
            name = str(node.get("$ref", "")).removeprefix(REF)
            if name in self._schemas and name not in used:
                used[name] = self._schemas[name]
                self._collect(used[name], used)
        if isinstance(node, dict | list):
            for child in node.values() if isinstance(node, dict) else node:
                self._collect(child, used)
