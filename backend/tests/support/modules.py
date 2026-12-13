# run in a fresh interpreter (a spawned process), so stdlib imports only
import importlib
import sys


# which of `names` are loaded once `module` is imported
def loaded_after(module: str, names: tuple[str, ...]) -> list[str]:
    importlib.import_module(module)
    return sorted(n for n in names if n in sys.modules)
