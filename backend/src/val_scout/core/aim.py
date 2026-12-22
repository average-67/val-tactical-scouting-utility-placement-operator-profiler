import math
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from collections.abc import Iterable

type Vec = tuple[float, float, float]

AIM_CLASSES = ("flash", "smoke", "wall", "recon", "stall")
# shown on a spot too: a trap goes where its owner looks; not part of the test
AIM_SHOWN = (*AIM_CLASSES, "placeable")
AIM_CELL = 500  # cm: the side of a cell a thrower's casts are grouped in for the aim test
AIM_DEGREES = 25  # a cast is aimed the same way within this angle of the mean direction
AIM_CASTS = 4  # casts with a view a spot needs before it shows an aim
AIM_SERIES = 3  # ... from this many series
AIM_TIGHT = 0.9  # ... and a mean unit vector this long (1 is every cast aimed alike)
AIM_EVENT_CASTS = 3  # casts of the next event the test needs
AIM_LEAGUE_CASTS = 10  # other teams' casts behind the league share
AIM_LEAGUE_TEAMS = 3
REACH = 1500.0  # cm: how far along the aim the place it points at is taken
# cm along the aim. Only Blaze has a measured value (90th percentile of its damaged victims);
# the other walls have no public value and are not drawn: add one only with its source.
WALL_CM = {"blaze": 2000.0}
FLAT = 0.2  # a horizontal part shorter than this points at no place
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
