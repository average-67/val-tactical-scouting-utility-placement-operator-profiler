from typing import TYPE_CHECKING, cast

from val_scout.dao.by_window import ByWindow

if TYPE_CHECKING:
    from sqlalchemy import Connection

CONN = cast("Connection", object())


def test_prepared_and_lazy_windows_give_the_same_rows() -> None:
    reads: list[list[str]] = []

    def read(_conn: Connection, scope: str, windows: list[str]) -> dict[str, str]:
        reads.append(windows)
        return {w: f"{scope}:{w}" for w in windows}

    cache = ByWindow(read)
    cache.prepare(CONN, "haven", ["b", "a"])
    assert cache(CONN, "haven", "a") == "haven:a"
    assert reads == [["a", "b"]]  # one read, sorted, nothing read twice
    assert cache(CONN, "haven", "c") == "haven:c"
    assert reads == [["a", "b"], ["c"]]  # a window nobody prepared is read when asked
    cache.cache_clear()
    assert cache.found == {}
