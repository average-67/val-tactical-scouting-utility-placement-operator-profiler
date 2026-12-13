import ast
from pathlib import Path

import val_scout

ROOT = Path(val_scout.__file__).parent
# file under val_scout/ -> why a query may live there; empty: the queries are all in dao/
ALLOWED: dict[str, str] = {}


def _calls(path: Path) -> list[str]:
    found = []
    for node in ast.walk(ast.parse(path.read_text())):
        if not isinstance(node, ast.Call):
            continue
        f = node.func
        if (isinstance(f, ast.Name) and f.id in {"select", "text"}) or (
            isinstance(f, ast.Attribute) and f.attr == "execute"
        ):
            found.append(f"{path.relative_to(ROOT)}:{node.lineno}")
    return found


def test_queries_live_in_dao() -> None:
    outside = [
        hit
        for path in sorted(ROOT.rglob("*.py"))
        if path.relative_to(ROOT).parts[0] != "dao" and str(path.relative_to(ROOT)) not in ALLOWED
        for hit in _calls(path)
    ]
    assert outside == []


def test_dao_never_imports_services() -> None:
    bad = [
        str(path.relative_to(ROOT))
        for path in sorted((ROOT / "dao").rglob("*.py"))
        if "val_scout.services" in path.read_text()
    ]
    assert bad == []
