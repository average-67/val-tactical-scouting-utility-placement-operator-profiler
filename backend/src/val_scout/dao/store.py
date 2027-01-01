from collections import OrderedDict, defaultdict
from contextlib import contextmanager
from functools import wraps
from sys import intern
from threading import RLock
from typing import TYPE_CHECKING, Any, Concatenate

from sqlalchemy import create_engine, true

from val_scout.core.windows import ALL

if TYPE_CHECKING:
    from collections.abc import Callable, Generator

    from sqlalchemy import ColumnElement, Engine, Executable, FromClause


type Key = tuple[Any, ...]

MISSING = object()
RECENT = 500


def connect(url: str, *, read_only: bool = True) -> Engine:
    options = f"-c timezone=UTC -c default_transaction_read_only={'on' if read_only else 'off'}"
    return create_engine(
        url,
        pool_pre_ping=True,
        pool_size=2,
        max_overflow=2,
        connect_args={"options": options},
    )


class Store:
    def __init__(self, engine: Engine, *, detail_only: bool = False) -> None:
        self.engine = engine
        self.detail_only = detail_only
        self._kept: dict[Key, Any] = {}
        self._recent: defaultdict[Any, OrderedDict[Key, Any]] = defaultdict(OrderedDict)
        self._turns: dict[Key, RLock] = {}
        self._lock = RLock()

    def rows(self, query: Executable) -> list[Any]:
        with self.engine.connect() as db:
            return list(db.execute(query).all())

    def dicts(self, query: Executable) -> list[dict[str, Any]]:
        with self.engine.connect() as db:
            found = db.execute(query)
            names = list(found.keys())
            return [
                {n: intern(v) if type(v) is str else v for n, v in zip(names, row, strict=True)}
                for row in found
            ]

    def in_scope(self, table: FromClause) -> ColumnElement[bool]:
        return table.c.detail if self.detail_only else true()

    @contextmanager
    def _turn(self, key: Key) -> Generator[None]:
        with self._lock:
            turn = self._turns.setdefault(key, RLock())
        try:
            with turn:
                yield
        finally:
            with self._lock:
                self._turns.pop(key, None)

    def keep[T](self, key: Key, work: Callable[[], T]) -> T:
        if key not in self._kept:
            with self._turn(key):
                if key not in self._kept:
                    self._kept[key] = work()
        return self._kept[key]

    def keep_recent[T](self, key: Key, work: Callable[[], T]) -> T:
        recent = self._recent[key[0]]
        found = recent.get(key, MISSING)
        if found is not MISSING:
            return found
        with self._turn(key):
            found = recent.get(key, MISSING)
            if found is MISSING:
                found = work()
                self._remember(recent, key, found)
        return found

    def _remember(self, recent: OrderedDict[Key, Any], key: Key, found: object) -> None:
        if found is None:
            return
        with self._lock:
            recent[key] = found
            while len(recent) > RECENT:
                recent.popitem(last=False)


def kept[**P, T](
    read: Callable[Concatenate[Store, P], T],
) -> Callable[Concatenate[Store, P], T]:
    @wraps(read)
    def remembered(store: Store, *args: P.args, **kwargs: P.kwargs) -> T:
        keep = store.keep if not args or args[0] == ALL else store.keep_recent
        key = (read, args, *sorted(kwargs.items()))
        return keep(key, lambda: read(store, *args, **kwargs))

    return remembered
