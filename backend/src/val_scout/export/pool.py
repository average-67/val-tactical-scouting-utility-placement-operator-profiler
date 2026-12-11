# Work that needs nothing from another map runs in worker processes, one build connection each.

from collections.abc import Callable, Mapping
from concurrent.futures import ProcessPoolExecutor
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
# without a file, runs in this process; the workers read the build database read-only.
def per_map[T](
    conn: Connection, cost: Mapping[str, int], work: MapWork[T], context: object, workers: int
) -> dict[str, T]:
    path = conn.engine.url.database
    if workers < 2 or not path or not cost:  # noqa: PLR2004
        return {m: work(conn, m, context) for m in cost}
    order = sorted(cost, key=lambda m: (-cost[m], m))
    with ProcessPoolExecutor(
        min(workers, len(order)), initializer=_open, initargs=(path, work, context)
    ) as pool:
        done = dict(zip(order, pool.map(_run, order), strict=True))
    return typing_cast("dict[str, T]", {m: done[m] for m in cost})
