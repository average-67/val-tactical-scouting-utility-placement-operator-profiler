import re
from typing import Any

import pytest
from fastapi.routing import APIRoute

from val_scout.api.app import contract
from val_scout.api.routes import routers
from val_scout.schemas.enums import Unit

ERROR_REF = "#/components/schemas/ErrorOut"
METHODS = ("get", "post", "put", "patch", "delete")


@pytest.fixture(scope="module")
def spec() -> tuple[dict[str, Any], dict[str, str]]:
    names = {
        f"{method.lower()} {r.path}": r.name
        for router in routers()
        for r in router.routes
        if isinstance(r, APIRoute)
        for method in r.methods or ()
    }
    return contract(), names


def _operations(doc: dict[str, Any]) -> list[tuple[str, str, dict[str, Any]]]:
    return [
        (f"{method} {path}", f"{method.upper()} {path}", op)
        for path, item in doc["paths"].items()
        for method, op in item.items()
        if method in METHODS
    ]


def _walk(node: object, path: str = "") -> list[tuple[str, dict[str, Any]]]:
    found = []
    if isinstance(node, dict):
        found.append((path, node))
        for key, value in node.items():
            found += _walk(value, f"{path}/{key}")
    elif isinstance(node, list):
        for i, value in enumerate(node):
            found += _walk(value, f"{path}/{i}")
    return found


def test_openapi_conventions(spec: tuple[dict[str, Any], dict[str, str]]) -> None:
    doc, functions = spec
    problems = []
    for key, where, op in _operations(doc):
        if op.get("operationId") != functions[key]:
            problems.append(f"{where}: operationId is not the function name")
        if len(op.get("tags", [])) != 1:
            problems.append(f"{where}: needs exactly one tag")
        for code in ("404", "422"):
            content = op.get("responses", {}).get(code, {}).get("content", {})
            if content.get("application/json", {}).get("schema", {}).get("$ref") != ERROR_REF:
                problems.append(f"{where}: {code} is not ErrorOut")
    for path, node in _walk(doc):
        named = path.startswith("/components/schemas/") and path.count("/") == 3
        if "enum" in node and not named:
            problems.append(f"{path}: inline enum, use a named schema")
        if node.get("additionalProperties") in ({}, True):
            problems.append(f"{path}: untyped dict")
    assert not problems, "\n".join(problems)


def test_a_unit_is_one_lowercase_plural_word() -> None:
    assert all(re.fullmatch(r"[a-z]+", u.value) for u in Unit)
