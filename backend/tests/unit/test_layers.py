# A command package serves one command; the shared packages serve all of them.

import ast
from pathlib import Path

import val_scout

ROOT = Path(val_scout.__file__).parent
COMMANDS = {"ingest", "export", "evaluate", "api"}
SHARED = {"core", "dao", "schemas", "services"}
EXCEPTIONS = {
    # an export without a cached evaluation runs the repeat tests itself
    ("export/build.py", "evaluate"),
    # the repeat tests spread over the export's worker processes
    ("evaluate/evaluation.py", "export"),
}


def targets(path: Path) -> set[str]:
    found = set()
    for node in ast.walk(ast.parse(path.read_text())):
        if isinstance(node, ast.ImportFrom):
            assert node.level == 0, f"{path}: relative import"
            names = [node.module or ""]
        elif isinstance(node, ast.Import):
            names = [a.name for a in node.names]
        else:
            continue
        found |= {n.split(".")[1] for n in names if n.startswith("val_scout.")}
    return found


def crossings(owners: set[str], imported: set[str]) -> set[tuple[str, str]]:
    return {
        (path.relative_to(ROOT).as_posix(), target)
        for owner in owners
        for path in (ROOT / owner).rglob("*.py")
        for target in targets(path) & imported
        if target != owner
    }


def test_command_packages_import_each_other_only_by_the_listed_exceptions() -> None:
    assert crossings(COMMANDS, COMMANDS) == EXCEPTIONS


def test_shared_packages_import_no_command_package() -> None:
    assert crossings(SHARED, COMMANDS) == set()
