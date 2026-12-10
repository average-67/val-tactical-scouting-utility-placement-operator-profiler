import multiprocessing
from concurrent.futures import ProcessPoolExecutor

from support.modules import loaded_after

HEAVY = ("polars", "numpy", "sklearn", "pandas", "pyarrow", "uvicorn")


# in a fresh interpreter: this one has imported the whole test suite
def test_app_import_is_slim() -> None:
    fresh = multiprocessing.get_context("spawn")
    with ProcessPoolExecutor(max_workers=1, mp_context=fresh) as pool:
        assert pool.submit(loaded_after, "val_scout.api.app", HEAVY).result() == []
    with ProcessPoolExecutor(max_workers=1, mp_context=fresh) as pool:
        assert pool.submit(loaded_after, "val_scout.cli", HEAVY).result() == []
