import math
from collections import defaultdict
from typing import TYPE_CHECKING

from val_scout.core import callouts, minimaps
from val_scout.core.aim import (
    AIM_CASTS,
    AIM_LEAGUE_CASTS,
    AIM_LEAGUE_TEAMS,
    AIM_SERIES,
    AIM_TIGHT,
    FLAT,
    REACH,
    WALL_CM,
    Vec,
    aimed,
    direction,
)
from val_scout.core.evidence import Share
from val_scout.schemas.spots import Aim, Wall
from val_scout.services.spots.cluster import UTILITY_RADIUS, Cast, memo

if TYPE_CHECKING:
    from collections.abc import Callable, Collection

    from val_scout.core.points import Point
    from val_scout.services.ledger import GameInfo

type Square = tuple[str, int, int]


class AimIndex(defaultdict[Square, list[Cast]]):
    def __init__(self) -> None:
        super().__init__(list)


def aim_index(found: list[Cast], side: str) -> AimIndex:
    def build() -> AimIndex:
        index = AimIndex()
        for c in found:
            if c.side == side and c.view is not None and c.x is not None and c.y is not None:
                sq = (
                    c.ability or "",
                    math.floor(c.x / UTILITY_RADIUS),
                    math.floor(c.y / UTILITY_RADIUS),
                )
                index[sq].append(c)
        return index

    return memo(found, f"aim:{side}", build)


def _league(
    index: AimIndex, played: Collection[str], ability: str, at: Point, along: Vec
) -> Share | None:
    sx, sy = math.floor(at.x / UTILITY_RADIUS), math.floor(at.y / UTILITY_RADIUS)
    r2 = UTILITY_RADIUS * UTILITY_RADIUS
    near = [
        c
        for dx in (-1, 0, 1)
        for dy in (-1, 0, 1)
        for c in index.get((ability, sx + dx, sy + dy), ())
        if c.game_id not in played and (c.x - at.x) ** 2 + (c.y - at.y) ** 2 < r2  # ty: ignore[unsupported-operator]
    ]
    if len(near) < AIM_LEAGUE_CASTS or len({c.team_id for c in near}) < AIM_LEAGUE_TEAMS:
        return None
    return Share(count=aimed((c.view for c in near if c.view), along), total=len(near))


# the cell a point ahead of a cast falls in; an aim out over the edge of the image points at none
def _ahead(map_name: str, x: float, y: float) -> int | None:
    try:
        return minimaps.cell_of(map_name, x, y)
    except ValueError:
        return None


def aim_line(
    map_name: str,
    spot: tuple[str, Point],
    views: list[tuple[str, Vec]],
    league: tuple[Callable[[], AimIndex], Collection[str]],  # and the games the team played
    info: GameInfo,
) -> Aim | None:
    if len(views) < AIM_CASTS or len({info.series.get(g) for g, _ in views}) < AIM_SERIES:
        return None
    tight, along = direction(v for _, v in views)
    if along is None or tight < AIM_TIGHT:
        return None
    ability, at = spot
    ux, uy, uz = along
    toward = to_cell = bearing = None
    if math.hypot(ux, uy) >= FLAT:
        to_cell = _ahead(map_name, at.x + REACH * ux, at.y + REACH * uy)
        toward = None if to_cell is None else callouts.near(map_name, to_cell)
        m = minimaps.MINIMAPS[map_name]
        bearing = round(math.degrees(math.atan2(ux * m.y_mult, uy * m.x_mult))) % 360
    wall = None
    if to_cell is not None and ability in WALL_CM:
        reach = WALL_CM[ability]
        flat = math.hypot(ux, uy)
        end = _ahead(map_name, at.x + reach * ux / flat, at.y + reach * uy / flat)
        if end is not None:
            wall = Wall(
                from_cell=minimaps.cell_of(map_name, at.x, at.y), end_cell=end, length_m=reach / 100
            )
    index, played = league
    return Aim(
        toward=toward,
        to_cell=to_cell,
        bearing=bearing,
        pitch=round(math.degrees(math.asin(uz))),
        wall=wall,
        steady=round(tight, 2),
        within=Share(count=aimed((v for _, v in views), along), total=len(views)),
        league=_league(index(), played, ability, at, along),
    )
