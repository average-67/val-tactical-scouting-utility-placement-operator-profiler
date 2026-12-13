# The leak scan is the independent verdict: it reads the pure relations and never the writer's
# repairs, and the writer's package never reads the scan.

import ast
import subprocess
import sys
from pathlib import Path

import val_scout

ROOT = Path(val_scout.__file__).parent
EXPORT = ROOT / "export"
PRIVACY = EXPORT / "privacy"
LEAK = EXPORT / "leak"
MODULES = [
    EXPORT / f"{name}.py"
    for name in ("build", "claims", "answer_rows", "layout", "map_jobs", "passes")
]
SETTLE = "val_scout.export.privacy.settle"


def imports(path: Path) -> list[tuple[str, str]]:
    found = []
    for node in ast.walk(ast.parse(path.read_text())):
        if isinstance(node, ast.ImportFrom):
            assert node.level == 0, f"{path.name}: relative import"
            found += [(node.module or "", a.name) for a in node.names]
        elif isinstance(node, ast.Import):
            found += [(a.name, "") for a in node.names]
    return found


def modules_of(path: Path) -> set[str]:
    return {m for m, _ in imports(path)} | {f"{m}.{n}" for m, n in imports(path)}


def test_the_scan_never_imports_the_writers_repairs() -> None:
    for path in (*LEAK.glob("*.py"), PRIVACY / "kept.py"):
        assert SETTLE not in modules_of(path), path.name


# whatever the scan reaches, directly or not
def test_importing_the_scan_never_loads_the_writers_repairs() -> None:
    code = f"import sys, val_scout.export.leak.scan; sys.exit({SETTLE!r} in sys.modules)"
    done = subprocess.run([sys.executable, "-I", "-c", code], check=False)  # noqa: S603
    assert done.returncode == 0


def test_the_privacy_package_never_imports_the_scan() -> None:
    for path in PRIVACY.glob("*.py"):
        assert not any(m.startswith("val_scout.export.leak") for m in modules_of(path)), path.name


def test_the_relations_never_import_the_writers_repairs() -> None:
    assert SETTLE not in modules_of(PRIVACY / "relations.py")


def test_no_private_name_is_imported_across_these_modules() -> None:
    for path in [*MODULES, *LEAK.glob("*.py"), *PRIVACY.glob("*.py")]:
        for module, name in imports(path):
            if module.startswith("val_scout.export"):
                assert not name.startswith("_"), f"{path.name} imports {module}.{name}"
