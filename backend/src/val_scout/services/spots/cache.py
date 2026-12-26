import pickle
from collections import defaultdict
from compression import zstd
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.points import Point
from val_scout.schemas.spots import AbilityRow, Spot

if TYPE_CHECKING:
    from collections.abc import Callable, Collection

    from sqlalchemy import Connection

    from val_scout.services.spots.cluster import Base, Cast


class Place(NamedTuple):
    casts: list[Cast]
    base: list[Base]  # the rounds each agent was played
    rounds: dict[str, int]  # each team's rounds


type Located = tuple[list[AbilityRow], list[tuple[Spot, Point]]] | None


# one map's casts and rounds for the windows asked for (`prepare`), one map held at a time;
# other windows are read when first needed. A cast in many windows is built once.
class PlaceCache:
    def __init__(self, read: Callable[[Connection, str, list[str]], dict[str, Place]]) -> None:
        self.read = read
        self.found: dict[tuple[Connection, str], dict[str, Place]] = {}

    def prepare(self, conn: Connection, map_name: str, windows: Collection[str]) -> None:
        held = self.found.get((conn, map_name), {})
        self.found = {(conn, map_name): held}  # one map at a time
        missing = sorted(set(windows) - held.keys())
        if missing:
            held.update(self.read(conn, map_name, missing))

    def __call__(self, conn: Connection, window: str, map_name: str) -> Place:
        self.prepare(conn, map_name, [window])
        return self.found[conn, map_name][window]

    def cache_clear(self) -> None:
        self.found.clear()


# workers send theirs back (`seed`) as zstd frames of their pickle: as live objects they were
# about half of the export process's memory
class LocatedCache:
    def __init__(self, compute: Callable[[Connection, str, str, str], Located]) -> None:
        self.compute = compute
        self.found: dict[tuple[Connection, str, str, str], Located] = {}
        self.seeded: dict[tuple[Connection, str, str, str], bytes] = {}
        # a worker's located, pickled there by claim share: the export forwards the bytes to the
        # claim shares, so this process neither unpickles nor pickles them again
        self.packed: dict[int, list[bytes]] = defaultdict(list)
        self.computed = 0  # entries this process worked out itself rather than being handed

    def __call__(self, conn: Connection, team: str, window: str, map_name: str) -> Located:
        key = (conn, team, window, map_name)
        if key in self.seeded:
            return pickle.loads(zstd.decompress(self.seeded[key]))  # noqa: S301 - our own bytes
        if key not in self.found:
            self.computed += 1
            self.found[key] = self.compute(conn, team, window, map_name)
        return self.found[key]

    def seed(self, conn: Connection, found: dict[tuple[str, str, str], Located]) -> None:
        self.seed_frames(conn, {key: self.frame(value) for key, value in found.items()})

    @staticmethod
    def frame(value: Located) -> bytes:
        return zstd.compress(pickle.dumps(value, pickle.HIGHEST_PROTOCOL))

    def seed_frames(self, conn: Connection, frames: dict[tuple[str, str, str], bytes]) -> None:
        self.seeded.update({(conn, *key): frame for key, frame in frames.items()})

    # the export's job is done with a window: what it worked out there is not read again
    def forget(self) -> None:
        self.found.clear()

    def cache_clear(self) -> None:
        self.found.clear()
        self.seeded.clear()
        self.packed.clear()
