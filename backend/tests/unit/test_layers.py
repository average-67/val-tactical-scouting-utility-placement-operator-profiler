# A command package serves one command; the shared packages serve all of them, in layers:
# schemas.enums and schemas.base, then core, then the rest of schemas, dao, services.

import ast
from pathlib import Path

import val_scout

ROOT = Path(val_scout.__file__).parent
COMMANDS = {"ingest", "export", "evaluate", "api", "openaccess"}
SHARED = {"core", "dao", "schemas", "services"}


def modules(path: Path) -> set[str]:
    found = set()
    for node in ast.walk(ast.parse(path.read_text())):
        if isinstance(node, ast.ImportFrom):
            assert node.level == 0, f"{path}: relative import"
            names = [node.module or ""]
        elif isinstance(node, ast.Import):
            names = [a.name for a in node.names]
        else:
            continue
        found |= {n for n in names if n.startswith("val_scout.")}
    return found


def targets(path: Path) -> set[str]:
    return {m.split(".")[1] for m in modules(path)}


def crossings(owners: set[str], imported: set[str]) -> set[tuple[str, str]]:
    return {
        (path.relative_to(ROOT).as_posix(), target)
        for owner in owners
        for path in (ROOT / owner).rglob("*.py")
        for target in targets(path) & imported
        if target != owner
    }


def test_command_packages_import_each_other_only_by_the_listed_exceptions() -> None:
    assert crossings(COMMANDS, COMMANDS) == set()


def test_shared_packages_import_no_command_package() -> None:
    assert crossings(SHARED, COMMANDS) == set()


BASE = {"val_scout.schemas.enums", "val_scout.schemas.base"}
ABOVE = {
    "core": {"dao", "services", "api", *COMMANDS},
    "schemas": {"dao", "services", "api", *COMMANDS},
    "dao": {"services", "api", *COMMANDS},
    "services": {"api", *COMMANDS},
}


def test_each_layer_imports_only_the_layers_below_it() -> None:
    for owner, banned in ABOVE.items():
        for path in (ROOT / owner).rglob("*.py"):
            found = modules(path)
            assert not {m.split(".")[1] for m in found} & banned, path
            if owner == "core":
                assert all(m in BASE for m in found if m.startswith("val_scout.schemas")), path


def test_ingest_never_imports_sqlalchemy() -> None:
    for path in (ROOT / "ingest").rglob("*.py"):
        for node in ast.walk(ast.parse(path.read_text())):
            names = [a.name for a in node.names] if isinstance(node, ast.Import) else []
            if isinstance(node, ast.ImportFrom):
                names = [node.module or ""]
            assert not any(n.split(".")[0] == "sqlalchemy" for n in names), path


def test_only_the_settings_module_reads_the_environment() -> None:
    found = []
    for path in ROOT.rglob("*.py"):
        rel = path.relative_to(ROOT).as_posix()
        for node in ast.walk(ast.parse(path.read_text())):
            from_os = isinstance(node, ast.ImportFrom) and node.module == "os"
            reads = from_os and any(a.name in {"environ", "getenv"} for a in node.names)
            if rel != "core/settings.py" and (
                reads or (isinstance(node, ast.Attribute) and node.attr in {"environ", "getenv"})
            ):
                found.append(rel)
    assert found == []
