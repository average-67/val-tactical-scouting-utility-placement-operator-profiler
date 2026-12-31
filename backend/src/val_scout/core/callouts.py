import json
import math
from functools import cache
from pathlib import Path

from val_scout.core.floor import GRID, centre

type Callout = tuple[str, str, float, float]

NEAR = 4.0


@cache
def _all() -> dict[str, list[Callout]]:
    raw = json.loads(
        (Path(__file__).parent.parent / "data" / "callouts.json").read_text(encoding="utf-8")
    )
    return {m: [(n, a, u, v) for n, a, u, v in rows] for m, rows in raw.items()}


def callouts(map_name: str) -> list[Callout]:
    return _all().get(map_name, [])


def _nearest(cell: int, found: list[Callout]) -> tuple[float, str, str] | None:
    u, v = centre(cell)
    return min(((math.hypot(cu - u, cv - v) * GRID, n, a) for n, a, cu, cv in found), default=None)


@cache
def near(map_name: str, cell: int) -> str | None:
    best = _nearest(cell, callouts(map_name))
    return None if best is None else best[1] if best[0] <= NEAR else best[2]


def nearest(map_name: str, cell: int) -> str | None:
    best = _nearest(cell, callouts(map_name))
    return best[1] if best else None


def sites(map_name: str) -> list[str]:
    return list(dict.fromkeys(n for n, *_ in callouts(map_name) if n.endswith(" Site")))


@cache
def nearest_site(map_name: str, cell: int) -> str | None:
    found = [c for c in callouts(map_name) if c[0].endswith(" Site")]
    best = _nearest(cell, found)
    return best[1] if best else None
