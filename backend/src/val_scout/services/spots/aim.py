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
    Vec,
    aimed,
    direction,
)
from val_scout.core.evidence import Evidence, Rate
from val_scout.core.rules import AIM_TEST
from val_scout.schemas.enums import Unit
from val_scout.schemas.spots import Aim
from val_scout.services.spots.cluster import UTILITY_RADIUS, Cast, memo

if TYPE_CHECKING:
    from val_scout.core.points import Point
    from val_scout.services.ledger import GameInfo

type Square = tuple[str, int, int]


class AimIndex(defaultdict[Square, list[tuple[str, float, float, Vec]]]):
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
                index[sq].append((c.team_id, c.x, c.y, c.view))
        return index

    return memo(found, f"aim:{side}", build)


def _league(index: AimIndex, team: str, ability: str, at: Point, along: Vec) -> Rate | None:
    sx, sy = math.floor(at.x / UTILITY_RADIUS), math.floor(at.y / UTILITY_RADIUS)
    r2 = UTILITY_RADIUS * UTILITY_RADIUS
    near = [
        (t, v)
        for dx in (-1, 0, 1)
        for dy in (-1, 0, 1)
        for t, x, y, v in index.get((ability, sx + dx, sy + dy), ())
        if t != team and (x - at.x) ** 2 + (y - at.y) ** 2 < r2
    ]
    if len(near) < AIM_LEAGUE_CASTS or len({t for t, _ in near}) < AIM_LEAGUE_TEAMS:
        return None
    return Rate(x=aimed((v for _, v in near), along), n=len(near), unit=Unit.casts)


def aim_line(
    map_name: str,
    spot: tuple[str, Point],
    views: list[tuple[str, Vec]],
    league: tuple[AimIndex, str],
    info: GameInfo,
) -> Aim | None:
    if len(views) < AIM_CASTS or len({info.series.get(g) for g, _ in views}) < AIM_SERIES:
        return None
    tight, along = direction(v for _, v in views)
    if along is None or tight < AIM_TIGHT:
        return None
    ability, at = spot
    ux, uy, _ = along
    toward = None
    if math.hypot(ux, uy) >= FLAT:
        cell = minimaps.cell_of(map_name, at.x + REACH * ux, at.y + REACH * uy)
        toward = callouts.near(map_name, cell)
    index, team = league
    return Aim(
        evidence=Evidence.history,
        test=AIM_TEST,
        toward=toward,
        steady=round(tight, 2),
        within=Rate(x=aimed((v for _, v in views), along), n=len(views), unit=Unit.casts),
        league=_league(index, team, ability, at, along),
    )
