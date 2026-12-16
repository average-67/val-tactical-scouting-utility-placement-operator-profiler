# Fields omitted from a partial GRID state are not deletions.


from compression import zstd
from datetime import datetime
from typing import TYPE_CHECKING

import orjson

if TYPE_CHECKING:
    from collections.abc import Iterator
    from pathlib import Path


def ts(value: str) -> float:
    return datetime.fromisoformat(value).timestamp()


def lines(path: Path) -> Iterator[str]:
    with zstd.open(path, "rt", encoding="utf-8") as f:
        yield from f


# Lists of objects with IDs merge by ID.
def merge(base: dict, delta: dict) -> None:
    for key, value in delta.items():
        old = base.get(key)
        if isinstance(value, dict) and isinstance(old, dict):
            merge(old, value)
        elif (
            isinstance(value, list) and isinstance(old, list) and _has_ids(value) and _has_ids(old)
        ):
            by_id = {item["id"]: item for item in old}
            for item in value:
                if item["id"] in by_id:
                    merge(by_id[item["id"]], item)
                else:
                    old.append(item)
        else:
            base[key] = value


def _has_ids(items: list) -> bool:
    return all(isinstance(i, dict) and "id" in i for i in items)


# State is only as fresh as the last parsed event; full states arrive at round starts,
# freeze-time ends and plants, which the reader parses. A later full state replaces every earlier
# one, so what comes before it is merged only if the state is read first (it is read at those
# events only): partial states wait as dicts, and lines the reader does not parse wait as text,
# counted by their flags. Merging them in order when read gives the state of merging each at once.
FULL, PARTIAL = '"includesFullState":true', '"includesFullState":false'


class StateTracker:
    def __init__(self) -> None:
        self.state: dict = {}
        self.pending: list[str | dict] = []
        self.full = 0
        self.partial = 0

    def apply(self, event: dict) -> None:
        incoming = event.get("seriesState")
        if not incoming:
            return
        if event.get("includesFullState"):
            self.state = incoming
            self.pending.clear()
            self.full += 1
        else:
            self.pending.append(incoming)
            self.partial += 1

    # A line of events the reader does not parse: only its state counts. The flags are counted as
    # text only when every event of the line is plainly an event with a flag and a non-empty
    # state (compact JSON, as the feeds are); any other line is refused and parsed.
    def defer(self, line: str) -> bool:
        full, partial = line.count(FULL), line.count(PARTIAL)
        events = line.count('"seriesState"')
        if not (
            full + partial == events == line.count('"includesFullState"')
            and events == line.count('"seriesState":{"')
        ):
            return False
        self.pending.append(line)
        self.full += full
        self.partial += partial
        return True

    def game(self, game_id: str) -> dict | None:
        for item in self.pending:
            if isinstance(item, dict):
                merge(self.state, item)
                continue
            for event in orjson.loads(item)["events"]:
                incoming = event.get("seriesState")
                if not incoming:
                    continue
                if event.get("includesFullState"):
                    self.state = incoming
                else:
                    merge(self.state, incoming)
        self.pending.clear()
        return next((g for g in self.state.get("games") or [] if g.get("id") == game_id), None)
