import gc
import logging
import pickle
import time
from concurrent.futures import ProcessPoolExecutor
from contextlib import contextmanager
from pathlib import Path
from typing import TYPE_CHECKING

from val_scout.dao.engine import BUILD_LIMIT, connect
from val_scout.export import claims
from val_scout.export.leak.payload import Finding, Known
from val_scout.export.leak.scan import scan
from val_scout.services.spots import build as spots

if TYPE_CHECKING:
    from collections.abc import Generator

    from sqlalchemy import Connection, Engine

log = logging.getLogger("val_scout")

# claim shares at once: each holds up to 2 GB; more of them next to this process do not fit 6 GB
CHECK_PROCESSES = 3


# A share builds millions of objects and frees them without cycles; the collector, run again and
# again over the growing heap, made unpickling a seed 4 times slower, so it is off for a share.
@contextmanager
def _no_gc() -> Generator[None]:
    gc.disable()
    try:
        yield
    finally:
        gc.enable()


def _scan_file(path: Path, known: Known, share: tuple[int, int]) -> tuple[list[Finding], float]:
    start = time.perf_counter()
    app = connect(path, read_only=True, limit=BUILD_LIMIT)
    try:
        with _no_gc():
            return scan(app, known, share), time.perf_counter() - start
    finally:
        app.dispose()


# The scan and the claim check each read the written database; with workers the scan runs in
# shares while the claims are counted here.
def _claim_share(
    written: Path,
    build_path: str,
    seed: list[bytes],
    share: tuple[int, int],
) -> tuple[list[Finding], float, float, int]:
    start = time.perf_counter()
    app = connect(written, read_only=True, limit=BUILD_LIMIT)
    build = connect(Path(build_path), read_only=True, limit=BUILD_LIMIT)
    try:
        with build.connect() as conn, _no_gc():
            for blob in seed:
                spots.located.seed(conn, pickle.loads(blob))  # noqa: S301 - our own bytes
            seeded = time.perf_counter() - start
            found = claims.check(app, build, conn, share)
            return found, time.perf_counter() - start, seeded, spots.located.computed
    finally:
        app.dispose()
        build.dispose()


# Both checks run in shares of teams; with workers, claim shares get the export's spot search, so
# none clusters again.
def check_written(app: Engine, build: Engine, conn: Connection, workers: int) -> list[Finding]:
    written = Path(str(app.url.database))
    known = Known.of(build, conn)
    path = build.url.database
    n = claims.shares(workers)
    if workers < 2 or not path:  # noqa: PLR2004
        # one share's answers in memory at a time; a place two shares both name counts once
        scanned = [f for k in range(n) for f in scan(app, known, (k, n))]
        claimed = [f for k in range(n) for f in claims.check(app, build, conn, (k, n))]
        return list(dict.fromkeys([*scanned, *claimed]))
    start = time.perf_counter()
    ends: dict[str, list[float]] = {"claim": [], "scan": []}
    # at most `CHECK_PROCESSES`, one fewer than `workers`: claim shares (the longer work) first,
    # then the scan shares
    with ProcessPoolExecutor(
        max(1, min(workers - 1, CHECK_PROCESSES)), max_tasks_per_child=1
    ) as pool:
        claimed = [
            pool.submit(
                _claim_share,
                written,
                path,
                spots.located.packed.get(k, []),
                (k, n),
            )
            for k in range(n)
        ]
        shares = [pool.submit(_scan_file, written, known, (k, n)) for k in range(n)]
        for name, group in (("claim", claimed), ("scan", shares)):
            for future in group:
                future.add_done_callback(
                    lambda _, stage=name: ends[stage].append(time.perf_counter())
                )
        found: list[Finding] = []
        for name, group in (("scan", shares), ("claim", claimed)):
            for k, future in enumerate(group):
                part, seconds, *seeding = future.result()
                found += part
                log.info("%s share %d of %d: %.1f s", name, k, n, seconds)
                if seeding:
                    log.info(
                        "claim share %d: seed unpickled in %.1f s, %d located recomputed",
                        k,
                        *seeding,
                    )
        log.info(
            "phase checks: last claim share %.1f s, last scan share %.1f s (overlapped)",
            max(ends["claim"]) - start,
            max(ends["scan"]) - start,
        )
        return found
