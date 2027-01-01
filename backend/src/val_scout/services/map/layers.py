from typing import TYPE_CHECKING, Any

from val_scout.core.map.floor import GRID, centre
from val_scout.core.map.minimaps import frame_image
from val_scout.core.rules import SIDES
from val_scout.schemas.map.maps import Frame, MapLayer

if TYPE_CHECKING:
    from collections.abc import Mapping


def layer(
    map_name: str, columns: list[str], rows: list[list[int]], **names: list[str]
) -> dict[str, Any]:
    shown = sorted(rows)
    return {
        "grid": GRID,
        "frame": Frame(image=frame_image(map_name), grid=GRID),
        "columns": columns,
        "rows": shown,
        "names": {"side": SIDES, **names},
        "u": [round(centre(row[0])[0], 4) for row in shown],
        "v": [round(centre(row[0])[1], 4) for row in shown],
    }


def plain(map_name: str, found: Mapping[tuple[int, str], int]) -> MapLayer:
    rows = [[cell, SIDES.index(side), n] for (cell, side), n in found.items()]
    return MapLayer(**layer(map_name, ["cell", "side", "count"], rows))
