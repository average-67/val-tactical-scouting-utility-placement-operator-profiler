# Work that needs nothing from another map runs in worker processes, one build connection each.

from collections.abc import Callable, Mapping
from concurrent.futures import Future, ProcessPoolExecutor
from pathlib import Path
from typing import Any
from typing import cast as typing_cast

from sqlalchemy import Connection

from val_scout.dao.engine import connect

# worker process state: the read-only build connection, the function and its context
_STATE: dict[str, Any] = {}

type MapWork[T] = Callable[[Connection, str, Any], T]


def _open(path: str, work: MapWork, context: object) -> None:
    _STATE["conn"] = connect(Path(path), read_only=True).connect()
    _STATE["work"], _STATE["context"] = work, context


def _run(map_name: str) -> object:
    return _STATE["work"](_STATE["conn"], map_name, _STATE["context"])


# `work(conn, map, context)` for each map of `cost` (its relative cost), keyed in that order. The
# costliest maps start first so none is left running alone at the end. One worker, or a database
# without a file, runs in this process when `results` is called; the workers read the build
# database read-only and run while the caller does other work.
class MapJobs[T]:
    def __init__(
        self,
        conn: Connection,
        cost: Mapping[str, int],
        work: MapWork[T],
        context: object,
        workers: int,
    ) -> None:
        self.conn, self.cost, self.work, self.context = conn, cost, work, context
        self.pool: ProcessPoolExecutor | None = None
        self.futures: dict[str, Future] = {}
        path = conn.engine.url.database
        if workers >= 2 and path and cost:  # noqa: PLR2004
            order = sorted(cost, key=lambda m: (-cost[m], m))
            self.pool = ProcessPoolExecutor(
                min(workers, len(order)), initializer=_open, initargs=(path, work, context)
            )
            self.futures = {m: self.pool.submit(_run, m) for m in order}

    def __enter__(self) -> MapJobs[T]:
        return self

    def __exit__(self, *_: object) -> None:
        if self.pool is not None:
            self.pool.shutdown(cancel_futures=True)

    def results(self) -> dict[str, T]:
        if self.pool is None:
            return {m: self.work(self.conn, m, self.context) for m in self.cost}
        return {m: typing_cast("T", self.futures[m].result()) for m in self.cost}


def per_map[T](
    conn: Connection, cost: Mapping[str, int], work: MapWork[T], context: object, workers: int
) -> dict[str, T]:
    with MapJobs(conn, cost, work, context, workers) as jobs:
        return jobs.results()
