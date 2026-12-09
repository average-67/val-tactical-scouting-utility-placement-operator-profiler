# Read a GRID feed: decode the lines that carry a wanted event, and keep the series state.


import json
from compression import zstd
from datetime import datetime
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from collections.abc import Iterator
    from pathlib import Path


def ts(value: str) -> float:
    return datetime.fromisoformat(value).timestamp()


def lines(path: Path) -> Iterator[str]:
    with zstd.open(path, "rt", encoding="utf-8") as f:
        yield from f


# Each event of the lines holding one of `markers`, with its time; every other line is skipped by
# a substring check before JSON decoding, which keeps a full ingest to a few minutes.
def read_events(path: Path, markers: tuple[str, ...]) -> Iterator[tuple[float, dict]]:
    for line in lines(path):
        if not any(m in line for m in markers):
            continue
        envelope = json.loads(line)
        at = ts(envelope["occurredAt"])
        for event in envelope["events"]:
            yield at, event


# Merge `delta` into `base` in place: dicts by key, lists of objects with an `id` by ID.
#
# A key missing from `delta` is kept, never deleted; any other value replaces the old one.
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


# The series state as the events tell it.
#
# A state with `includesFullState` replaces the kept one; a partial state is merged into it by
# ID. Only events the reader parses reach it, so it is as fresh as the last parsed event; full
# states arrive at round starts, freeze-time ends and plants, which the reader parses.
class StateTracker:
    def __init__(self) -> None:
        self.state: dict = {}
        self.full = 0
        self.partial = 0

    def apply(self, event: dict) -> None:
        incoming = event.get("seriesState")
        if not incoming:
            return
        if event.get("includesFullState"):
            self.state = incoming
            self.full += 1
        else:
            merge(self.state, incoming)
            self.partial += 1

    def game(self, game_id: str) -> dict | None:
        return next((g for g in self.state.get("games") or [] if g.get("id") == game_id), None)
