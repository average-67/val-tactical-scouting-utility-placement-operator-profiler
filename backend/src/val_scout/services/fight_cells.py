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

TOP_CELLS = 12  # cells kept per side and kind

type Found = dict[tuple[str, str, str], Counter[int]]  # (team, side, kind) -> cell -> count


def _read(conn: Connection, map_name: str, windows: list[str]) -> dict[str, Found]:
    out: dict[str, Found] = {w: defaultdict(Counter) for w in windows}
    for team, window, side, kind, at, n in fight_reads.fight_cells(
        conn, rows.kept(conn), map_name, windows
    ):
        out[window][team, side, kind][at] += int(n)
    return out


cells = per_run(ByWindow(_read))


def build(conn: Connection, team: str, window: str, map_name: str) -> FightsLayer | None:
    found = cells(conn, map_name, window)
    out = []
    for side in Side:
        for kind in FightKind:
            c = found.get((team, side.value, kind.value), Counter())
            total = c.total()
            for at, n in sorted(c.items(), key=lambda kv: (-kv[1], kv[0]))[:TOP_CELLS]:
                out.append(
                    FightCell(
                        cell=at,
                        u=(at % GRID + 0.5) / GRID,
                        v=(at // GRID + 0.5) / GRID,
                        callout=near(map_name, at),
                        side=side,
                        kind=kind,
                        count=Share(count=n, total=total),
                    )
                )
    return FightsLayer(map=map_name, cells=out) if out else None
