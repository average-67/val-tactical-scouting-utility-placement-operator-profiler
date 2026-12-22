# data/callouts.json: Riot's published positions. A site is the middle of the recorded plants;
# a wide one has a second point with the same name.

import json
import math
from functools import cache
from pathlib import Path

from val_scout.core.floor import GRID

type Callout = tuple[str, str, float, float]  # name, area, u, v

# The callouts of a map are a median 2.2 cells apart (max 7.8) on the 20-cell frame: 4 cells is
# about two gaps, so a spot names the place it is in or beside; further out it takes the area.
NEAR = 4.0  # cells


@cache
def _all() -> dict[str, list[Callout]]:
    raw = json.loads(
        (Path(__file__).parent.parent / "data" / "callouts.json").read_text(encoding="utf-8")
    )
    return {m: [(n, a, u, v) for n, a, u, v in rows] for m, rows in raw.items()}


def callouts(map_name: str) -> list[Callout]:
    return _all().get(map_name, [])


# (distance in cells, name, area); ties by name
def _nearest(cell: int, found: list[Callout]) -> tuple[float, str, str] | None:
    row, col = divmod(cell, GRID)
    u, v = (col + 0.5) / GRID, (row + 0.5) / GRID
    return min(((math.hypot(cu - u, cv - v) * GRID, n, a) for n, a, cu, cv in found), default=None)


# shortcut: straight-line distance on the frame, no walls, so a spot behind a wall may take the
# neighbour's name; upgrade with walkable distance if coaches report it
def near(map_name: str, cell: int) -> str | None:
    best = _nearest(cell, callouts(map_name))
    return None if best is None else best[1] if best[0] <= NEAR else best[2]


def nearest(map_name: str, cell: int) -> str | None:
    best = _nearest(cell, callouts(map_name))
    return best[1] if best else None


def sites(map_name: str) -> list[str]:
    return list(dict.fromkeys(n for n, *_ in callouts(map_name) if n.endswith(" Site")))


def nearest_site(map_name: str, cell: int) -> str | None:
    found = [c for c in callouts(map_name) if c[0].endswith(" Site")]
    best = _nearest(cell, found)
    return best[1] if best else None
