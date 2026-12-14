import ast
from pathlib import Path

import val_scout

ROOT = Path(val_scout.__file__).parent
# a call by these names, these methods or `sa.<name>(` is a query; so is importing the builders
CALLS = {"select", "text", "insert", "update", "delete", "exec_driver_sql", "read_database"}
METHODS = {
    "execute",
    "exec_driver_sql",
    "scalars",
    "scalar",
    "read_database",
    "sql",
    "query",
}
MODULE_CALLS = {"select", "text", "insert", "update", "delete"}  # `sa.select(`, not `c.update(`
IMPORTS = {"select", "text", "insert", "update", "delete"}


def queries(source: str) -> list[int]:
    found = []
    for node in ast.walk(ast.parse(source)):
        if isinstance(node, ast.Call):
            f = node.func
            if (isinstance(f, ast.Name) and f.id in CALLS) or (
                isinstance(f, ast.Attribute)
                and (
                    f.attr in METHODS
                    or (
                        f.attr in MODULE_CALLS
                        and isinstance(f.value, ast.Name)
                        and f.value.id in {"sa", "sqlalchemy"}
                    )
                )
            ):
                found.append(node.lineno)
        elif (
            isinstance(node, ast.ImportFrom)
            and (node.module or "").split(".")[0] == "sqlalchemy"
            and IMPORTS & {a.name for a in node.names}
        ):
            found.append(node.lineno)
    return found


def imports_services(source: str) -> bool:
    for node in ast.walk(ast.parse(source)):
        if isinstance(node, ast.Import):
            names = [a.name for a in node.names]
        elif isinstance(node, ast.ImportFrom):
            base = node.module or ""
            names = [base, *(f"{base}.{a.name}" for a in node.names)]
            if node.level:
                names = [f"{'.' * node.level}{n}" for n in names]
        else:
            continue
        if any(
            n.endswith("services") or ".services." in n or n.startswith("val_scout.services")
            for n in names
        ):
            return True
    return False


def test_queries_live_in_dao() -> None:
    outside = [
        f"{path.relative_to(ROOT)}:{line}"
        for path in sorted(ROOT.rglob("*.py"))
        if path.relative_to(ROOT).parts[0] != "dao"
        for line in queries(path.read_text())
    ]
    assert outside == []


def test_dao_never_imports_services() -> None:
    bad = [
        str(path.relative_to(ROOT))
        for path in sorted((ROOT / "dao").rglob("*.py"))
        if imports_services(path.read_text())
    ]
    assert bad == []


def test_the_gate_fires() -> None:
    assert queries("import sqlalchemy as sa\nsa.select(x)")
    assert queries("from sqlalchemy import select as q")
    assert queries('conn.exec_driver_sql("select 1")')
    assert queries("conn.execute(q)")
    assert not queries("rows = [r for r in found]")
    assert imports_services("from val_scout import services")
    assert imports_services("from ..services import rows")
    assert imports_services("import val_scout.services.rows")
    assert not imports_services("from val_scout.core import rules")
