# run in a fresh interpreter (a spawned process), so stdlib imports only
import importlib
import importlib.abc
import sys
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from collections.abc import Sequence
    from importlib.machinery import ModuleSpec
    from types import ModuleType


# refuses to import the given top-level packages, as an install without them would
class Missing(importlib.abc.MetaPathFinder):
    def __init__(self, names: tuple[str, ...]) -> None:
        self.names = names

    def find_spec(
        self, fullname: str, _path: Sequence[str] | None, _target: ModuleType | None = None
    ) -> ModuleSpec | None:
        if fullname.partition(".")[0] in self.names:
            raise ModuleNotFoundError(fullname)
        return None


# `val-scout` run with `argv` while `missing` cannot be imported (no `local` extra)
def cli_without(missing: tuple[str, ...], argv: list[str]) -> int:
    sys.meta_path.insert(0, Missing(missing))
    return importlib.import_module("val_scout.cli").main(argv)


# which of `names` are loaded once `module` is imported
def loaded_after(module: str, names: tuple[str, ...]) -> list[str]:
    importlib.import_module(module)
    return sorted(n for n in names if n in sys.modules)
