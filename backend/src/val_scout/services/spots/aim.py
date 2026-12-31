import math
from typing import TYPE_CHECKING

from val_scout.core.aim import (
    AIM_CASTS,
    AIM_LEAGUE_CASTS,
    AIM_LEAGUE_TEAMS,
    AIM_SERIES,
    AIM_TIGHT,
    FLAT,
    REACH,
    WALL_CM,
    aimed,
    direction,
)
from val_scout.core.callouts import near
from val_scout.core.evidence import Share
from val_scout.core.minimaps import MINIMAPS, cell_of
from val_scout.dao.reads.games import games_by_id
from val_scout.schemas.spots import Aim, Wall

if TYPE_CHECKING:
    from collections.abc import Collection

    from val_scout.core.aim import Vec
    from val_scout.core.points import Point
    from val_scout.dao.store import Store
    from val_scout.services.spots.find import Found, League


def _league(found: Found, league: League, met: Collection[int], along: Vec) -> Share | None:
    placed = league.index[found.side].get(found.ability)
    if placed is None:
        return None
    views, teams = [], set()
    for i in placed.near(found.x, found.y):
        game, _, team = placed.keys[i]
        view = placed.view(i)
        if view and game not in met and (league.games is None or game in league.games):
            views.append(view)
            teams.add(team)
    if len(views) < AIM_LEAGUE_CASTS or len(teams) < AIM_LEAGUE_TEAMS:
        return None
    return Share(count=aimed(views, along), total=len(views))


def _ahead(map_name: str, at: Point, along: Vec, reach: float) -> int | None:
    return cell_of(map_name, at.x + reach * along[0], at.y + reach * along[1])


def _wall(map_name: str, found: Found, along: Vec, flat: float) -> Wall | None:
    reach = WALL_CM.get(found.ability)
    here = cell_of(map_name, found.x, found.y)
    end = _ahead(map_name, found.point, along, reach / flat) if reach else None
    if reach is None or here is None or end is None:
        return None
    return Wall(from_cell=here, end_cell=end, length_m=reach / 100)


def aim_line(
    store: Store, map_name: str, found: Found, league: League, met: Collection[int]
) -> Aim | None:
    views = [view for _, view in found.views]
    series = {games_by_id(store)[game].series for game, _ in found.views}
    if len(views) < AIM_CASTS or len(series) < AIM_SERIES:
        return None
    tight, along = direction(views)
    if along is None or tight < AIM_TIGHT:
        return None
    to_cell = bearing = wall = None
    flat = math.hypot(along[0], along[1])
    if flat >= FLAT:
        to_cell = _ahead(map_name, found.point, along, REACH)
        m = MINIMAPS[map_name]
        turned = math.atan2(along[0] * m.y_mult, along[1] * m.x_mult)
        bearing = round(math.degrees(turned)) % 360
        wall = _wall(map_name, found, along, flat) if to_cell is not None else None
    return Aim(
        toward=None if to_cell is None else near(map_name, to_cell),
        to_cell=to_cell,
        bearing=bearing,
        pitch=round(math.degrees(math.asin(along[2]))),
        wall=wall,
        steady=round(tight, 2),
        within=Share(count=aimed(views, along), total=len(views)),
        league=_league(found, league, met, along),
    )
