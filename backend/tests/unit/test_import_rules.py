import ast
from typing import TYPE_CHECKING

import pytest

from val_scout.core.settings import SOURCE

if TYPE_CHECKING:
    from collections.abc import Iterator
    from pathlib import Path

BASE = ("core", "schemas.enums", "schemas.base")
MAY_IMPORT = {
    "core": BASE,
    "schemas": ("schemas", "core"),
    "dao": ("dao", "schemas", "core"),
    "services": ("services", "dao", "schemas", "core"),
    "evaluate": ("evaluate", "services", "dao", "schemas", "core"),
    "api": ("api", "services", "dao", "schemas", "core"),
}


def _trees(folder: Path) -> Iterator[tuple[str, ast.Module]]:
    for path in folder.rglob("*.py"):
        yield path.relative_to(SOURCE).as_posix(), ast.parse(path.read_text(encoding="utf-8"))


def _imports(tree: ast.Module) -> Iterator[str]:
    for node in ast.walk(tree):
        if isinstance(node, ast.ImportFrom) and node.module:
            yield node.module
        elif isinstance(node, ast.Import):
            yield from (name.name for name in node.names)


@pytest.mark.parametrize("package", MAY_IMPORT)
def test_imports_point_one_way(package: str) -> None:
    allowed = tuple(f"val_scout.{name}" for name in MAY_IMPORT[package])
    found = [
        f"{file} imports {name}"
        for file, tree in _trees(SOURCE / package)
        for name in _imports(tree)
        if name.startswith("val_scout") and not name.startswith(allowed)
    ]
    assert found == []


def test_sql_lives_in_dao() -> None:
    found = [
        f"{file} imports {name}"
        for file, tree in _trees(SOURCE)
        for name in _imports(tree)
        if name.split(".")[0] in {"sqlalchemy", "psycopg"} and not file.startswith("dao/")
    ]
    assert found == []


def test_only_the_settings_read_the_environment() -> None:
    found = [
        file
        for file, tree in _trees(SOURCE)
        for node in ast.walk(tree)
        if isinstance(node, ast.Attribute) and node.attr in {"environ", "getenv"}
    ]
    assert set(found) == {"core/settings.py"}
