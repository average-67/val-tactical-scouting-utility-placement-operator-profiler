import multiprocessing
from concurrent.futures import ProcessPoolExecutor

from support.modules import loaded_after, loaded_under

COMMANDS = ("val_scout.ingest", "val_scout.export", "val_scout.evaluate", "val_scout.jobs")
HEAVY = ("polars", "numpy", "sklearn", "pandas", "pyarrow", "uvicorn")


# in a fresh interpreter: this one has imported the whole test suite
def test_app_import_is_slim() -> None:
    fresh = multiprocessing.get_context("spawn")
    with ProcessPoolExecutor(max_workers=1, mp_context=fresh) as pool:
        assert pool.submit(loaded_after, "val_scout.api.app", HEAVY).result() == []
    with ProcessPoolExecutor(max_workers=1, mp_context=fresh) as pool:
        assert pool.submit(loaded_after, "val_scout.cli", HEAVY).result() == []


# `serve` and `openapi` load no ingest, export or evaluate code
def test_cli_and_app_load_no_command_code() -> None:
    fresh = multiprocessing.get_context("spawn")
    for module in ("val_scout.cli", "val_scout.api.app"):
        with ProcessPoolExecutor(max_workers=1, mp_context=fresh) as pool:
            assert pool.submit(loaded_under, module, COMMANDS).result() == []
