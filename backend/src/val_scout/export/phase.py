import logging
import sys
import time
from contextlib import contextmanager
from typing import TYPE_CHECKING

if sys.platform != "win32":
    import resource

if TYPE_CHECKING:
    from collections.abc import Generator

log = logging.getLogger("val_scout.export")


# one INFO line per export phase with its wall seconds and the process's peak memory so far
@contextmanager
def phase(name: str) -> Generator[None]:
    start = time.perf_counter()
    try:
        yield
    finally:
        peak = (
            0
            if sys.platform == "win32"
            else resource.getrusage(resource.RUSAGE_SELF).ru_maxrss // 1024
        )
        log.info("phase %s %.1f s, peak %d MB", name, time.perf_counter() - start, peak)
