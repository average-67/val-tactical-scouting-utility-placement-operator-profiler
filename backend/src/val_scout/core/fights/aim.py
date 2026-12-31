import math
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from collections.abc import Iterable

type Vec = tuple[float, float, float]

AIM_CLASSES = ("flash", "smoke", "wall", "recon", "stall")
AIM_SHOWN = (*AIM_CLASSES, "placeable")
AIM_CELL = 500
AIM_DEGREES = 25
AIM_CASTS = 4
AIM_SERIES = 3
AIM_TIGHT = 0.9
AIM_EVENT_CASTS = 3
AIM_LEAGUE_CASTS = 10
AIM_LEAGUE_TEAMS = 3
REACH = 1500.0
WALL_CM = {"blaze": 2000.0}
FLAT = 0.2
COS = math.cos(math.radians(AIM_DEGREES))


def direction(views: Iterable[Vec]) -> tuple[float, Vec | None]:
    n = sx = sy = sz = 0.0
    for x, y, z in views:
        n += 1
        sx += x
        sy += y
        sz += z
    size = math.sqrt(sx * sx + sy * sy + sz * sz)
    if not n or not size:
        return 0.0, None
    return size / n, (sx / size, sy / size, sz / size)


def aimed(views: Iterable[Vec], along: Vec) -> int:
    ux, uy, uz = along
    return sum(x * ux + y * uy + z * uz >= COS for x, y, z in views)


def turned(x: float, y: float, along_x: float, along_y: float) -> int:
    return round(math.degrees(math.atan2(x * along_y, y * along_x))) % 360


def tilt(z: float) -> int:
    return round(math.degrees(math.asin(max(-1.0, min(1.0, z)))))
