import multiprocessing
from concurrent.futures import ProcessPoolExecutor
from typing import TYPE_CHECKING

from support.modules import cli_without
from val_scout.core.settings import CONTRACT

if TYPE_CHECKING:
    from pathlib import Path

EXTRA = ("uvicorn",)  # the `local` extra a deploy install leaves out


# serve and openapi run on the main deps only, in a fresh interpreter without the extra
def test_serve_and_openapi_run_without_the_local_extra(tmp_path: Path) -> None:
    fresh = multiprocessing.get_context("spawn")
    with ProcessPoolExecutor(max_workers=1, mp_context=fresh) as pool:
        missing = str(tmp_path / "missing.duckdb")
        assert pool.submit(cli_without, EXTRA, ["serve", "--data", missing]).result() == 1
        check = ["openapi", "--check", "--out", str(CONTRACT)]
        assert pool.submit(cli_without, EXTRA, check).result() == 0
