# Where a team's players killed from and where they died on one map, as the busiest frame-grid
# cells per side. A record of what happened, not a forecast.

from collections import Counter, defaultdict
from typing import TYPE_CHECKING

from val_scout.core.callouts import near
from val_scout.core.evidence import Share
from val_scout.core.floor import GRID
from val_scout.dao.build_reads import fights as fight_reads
from val_scout.dao.run_cache import ByWindow, per_run
from val_scout.schemas.enums import FightKind, Side
from val_scout.schemas.maps import FightCell, FightsLayer
from val_scout.services import rows

if TYPE_CHECKING:
    from sqlalchemy import Connection

TOP_CELLS = 12  # cells kept per side and kind, over every weapon
TOP_GUN_CELLS = 8  # cells kept per side, kind and weapon

# (team, side, kind, weapon) -> cell -> count; weapon "" sums every weapon
type Found = dict[tuple[str, str, str, str], Counter[int]]


def _read(conn: Connection, map_name: str, windows: list[str]) -> dict[str, Found]:
    out: dict[str, Found] = {w: defaultdict(Counter) for w in windows}
    for team, window, side, kind, at, gun, n in fight_reads.fight_cells(
        conn, rows.kept(conn), map_name, windows
    ):
        out[window][team, side, kind, ""][at] += int(n)
        out[window][team, side, kind, gun][at] += int(n)
    return out


cells = per_run(ByWindow(_read))


def _cells(map_name: str, key: tuple[str, str, str, str], c: Counter[int]) -> list[FightCell]:
    _, side, kind, gun = key
    total, top = c.total(), TOP_GUN_CELLS if gun else TOP_CELLS
    return [
        FightCell(
            cell=at,
            u=(at % GRID + 0.5) / GRID,
            v=(at // GRID + 0.5) / GRID,
            callout=near(map_name, at),
            side=Side(side),
            kind=FightKind(kind),
            weapon=gun or None,
            count=Share(count=n, total=total),
        )
        for at, n in sorted(c.items(), key=lambda kv: (-kv[1], kv[0]))[:top]
    ]


def build(conn: Connection, team: str, window: str, map_name: str) -> FightsLayer | None:
    found = cells(conn, map_name, window)
    mine = sorted(
        (key for key in found if key[0] == team),
        key=lambda k: (k[1], k[2], k[3] != "", -found[k].total(), k[3]),
    )
    out = [cell for key in mine for cell in _cells(map_name, key, found[key])]
    return FightsLayer(map=map_name, cells=out) if out else None
