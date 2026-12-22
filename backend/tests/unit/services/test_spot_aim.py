from typing import TYPE_CHECKING

from val_scout.core import minimaps
from val_scout.core.points import Point
from val_scout.services.ledger import GameInfo
from val_scout.services.spots.aim import AimIndex, aim_line

if TYPE_CHECKING:
    from val_scout.schemas.spots import Aim

AT = Point(3000.0, 3000.0)


def _aim(ability: str, view: tuple[float, float, float], at: Point = AT) -> Aim | None:
    games = [f"g{i}" for i in range(4)]
    info = GameInfo({g: f"s{g}" for g in games}, {}, {}, {}, {}, {})
    return aim_line("lotus", (ability, at), [(g, view) for g in games], (AimIndex, "T"), info)


def test_the_aim_points_at_the_cell_15_m_along_it() -> None:
    aim = _aim("recon-bolt", (1.0, 0.0, 0.0))
    assert aim
    assert aim.to_cell == minimaps.cell_of("lotus", 3000.0 + 1500.0, 3000.0)
    assert aim.wall is None


def test_an_aim_up_or_down_points_at_no_cell() -> None:
    aim = _aim("recon-bolt", (0.0, 0.0, 1.0))
    assert aim
    assert aim.to_cell is None


def test_blaze_draws_an_estimated_wall_along_the_aim() -> None:
    aim = _aim("blaze", (1.0, 0.0, 0.0))
    assert aim
    assert aim.wall
    assert aim.wall.from_cell == minimaps.cell_of("lotus", 3000.0, 3000.0)
    assert aim.wall.end_cell == minimaps.cell_of("lotus", 5000.0, 3000.0)
    assert aim.wall.evidence == "estimated"


def test_an_aim_over_the_edge_of_the_minimap_keeps_its_direction_only() -> None:
    m = minimaps.MINIMAPS["lotus"]
    edge = Point((0.99 - m.y_add) / m.y_mult, (0.5 - m.x_add) / m.x_mult)
    aim = _aim("blaze", (-1.0, 0.0, 0.0), edge)
    assert aim
    assert aim.to_cell is None
    assert aim.toward is None
    assert aim.wall is None
    assert aim.bearing == 90
