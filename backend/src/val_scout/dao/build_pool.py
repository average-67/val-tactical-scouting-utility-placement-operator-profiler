# Work that needs nothing from other jobs (a map, a map's windows) runs in worker processes, one
# build connection each.

import logging
import time
from collections.abc import Callable, Hashable, Mapping
from concurrent.futures import Future, ProcessPoolExecutor
from pathlib import Path
from typing import Any
from typing import cast as typing_cast

from sqlalchemy import Connection

from val_scout.dao import run_cache
from val_scout.dao.engine import BUILD_LIMIT, connect

log = logging.getLogger("val_scout")

# worker process state: the read-only build connection, the function and its context
_STATE: dict[str, Any] = {}

type JobWork[K, T] = Callable[[Connection, K, Any], T]


def _open(path: str, work: JobWork, context: object) -> None:
    _STATE["conn"] = connect(Path(path), read_only=True, limit=BUILD_LIMIT).connect()
    _STATE["work"], _STATE["context"] = work, context


def _run(job: Hashable) -> tuple[object, float]:
    start = time.perf_counter()
    try:
        found = _STATE["work"](_STATE["conn"], job, _STATE["context"])
    finally:
        run_cache.clear()  # a job's reads would stay in this worker for every later job
    return found, time.perf_counter() - start


# `work(conn, job, context)` for each job of `cost` (its relative cost), keyed in that order. The
# costliest jobs start first so none is left running alone at the end. One worker, or a database
# without a file, runs in this process when `results` is called; the workers read the build
# database read-only and run while the caller does other work.
class Jobs[K: Hashable, T]:
    def __init__(
        self,
        conn: Connection,
        cost: Mapping[K, int],
        work: JobWork[K, T],
        context: object,
        workers: int,
    ) -> None:
        self.conn, self.cost, self.work, self.context = conn, cost, work, context
        self.workers = workers
        self.pool: ProcessPoolExecutor | None = None
        self.futures: dict[K, Future] = {}
        self.started = time.perf_counter()
        self.done: list[float] = []  # when each job finished, for the phase log
        path = conn.engine.url.database
        if workers >= 2 and path and cost:  # noqa: PLR2004
            order = sorted(cost, key=lambda job: (-cost[job], str(job)))
            # a process per job: what one job leaves in the heap is not carried into the next
            self.pool = ProcessPoolExecutor(
                min(workers, len(order)),
                initializer=_open,
                initargs=(path, work, context),
                max_tasks_per_child=1,
            )
            self.futures = {job: self.pool.submit(_run, job) for job in order}
            for future in self.futures.values():
                future.add_done_callback(lambda _: self.done.append(time.perf_counter()))

    def __enter__(self) -> Jobs[K, T]:
        return self

    def __exit__(self, *_: object) -> None:
        if self.pool is not None:
            self.pool.shutdown(cancel_futures=True)

    def results(self) -> dict[K, T]:
        if self.pool is None:
            found_here: dict[K, T] = {}
            for job in self.cost:
                found_here[job] = self.work(self.conn, job, self.context)
                run_cache.clear()  # a job's reads would stay in memory for every later job
            return found_here
        found: dict[K, T] = {}
        for job in self.cost:
            result, seconds = self.futures[job].result()
            found[job] = typing_cast("T", result)
            log.info("job %s cost %d: %.1f s", job, self.cost[job], seconds)
        log.info(
            "phase pool jobs: last of %d finished %.1f s after start",
            len(found),
            max(self.done) - self.started,
        )
        self.pool.shutdown()  # every result is in: the workers' memory goes back
        return found


def per_map[T](
    conn: Connection, cost: Mapping[str, int], work: JobWork[str, T], context: object, workers: int
) -> dict[str, T]:
    with Jobs(conn, cost, work, context, workers) as jobs:
        return jobs.results()
