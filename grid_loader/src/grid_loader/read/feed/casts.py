import json
import math
from compression import zstd
from datetime import datetime
from typing import TYPE_CHECKING, NamedTuple

if TYPE_CHECKING:
    from pathlib import Path

    from grid_loader.read.feed.map_view import Point
    from grid_loader.read.models import Json

SHORTEST_VIEW = 0.5

type Look = tuple[float, float, float]


class Cast(NamedTuple):
    event: str | None
    game: str
    at: float
    player: str
    ability: str
    place: Point
    look: Look | None


def read(path: Path) -> list[Cast]:
    with zstd.open(path, "rt", encoding="utf-8") as lines:
        return [cast for line in lines if (cast := _cast(json.loads(line)))]


def _cast(sent: Json) -> Cast | None:
    frame = sent.get("interpolated")
    if sent.get("quality") == "gap_exceeded":
        near = [f for f in (sent.get("frame_before"), sent.get("frame_after")) if f]
        frame = min(near, key=lambda f: abs(f["offset_ms"]))
    if not frame or not sent.get("ability") or not sent["in_grid"]:
        return None
    return Cast(
        sent.get("grid_event_id"),
        sent["game_id"],
        datetime.fromisoformat(sent["occurred_at"]).timestamp(),
        sent["player_id"],
        sent["ability"],
        (frame["position"]["x"], frame["position"]["y"]),
        _look(frame.get("view")),
    )


def _look(view: Json | None) -> Look | None:
    if not view:
        return None
    size = math.sqrt(sum(view[axis] ** 2 for axis in "xyz"))
    if size < SHORTEST_VIEW:
        return None
    return view["y"] / size, -view["x"] / size, view["z"] / size
