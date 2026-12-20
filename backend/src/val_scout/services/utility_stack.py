from collections import Counter, defaultdict
from itertools import groupby
from typing import TYPE_CHECKING

from val_scout.core.abilities import utility_class
from val_scout.core.callouts import near
from val_scout.core.evidence import Share
from val_scout.core.rules import STACK_CASTS
from val_scout.dao.build_reads import positions as position_reads
from val_scout.dao.run_cache import ByWindow, per_run
from val_scout.schemas.enums import Side
from val_scout.schemas.maps import StackedRow
from val_scout.services import rows

if TYPE_CHECKING:
    from sqlalchemy import Connection

SideTotals = dict[tuple[str, str], int]  # (team, side) to the rounds played
Stacks = dict[str, Counter[tuple[str, str, str]]]  # team to (side, area, kind) to rounds stacked


def _read_totals(conn: Connection, map_name: str, windows: list[str]) -> dict[str, SideTotals]:
    out: dict[str, SideTotals] = {w: {} for w in windows}
    for team, window, side, n in position_reads.side_rounds(
        conn, rows.kept(conn), map_name, windows
    ):
        out[window][team, side] = n
    return out


# A round is stacked on an area when the team cast STACK_CASTS or more setups of one kind from
# cells of that area (the area is the nearest callout of the cell); only counts leave this fold.
def _read_stacks(conn: Connection, map_name: str, windows: list[str]) -> dict[str, Stacks]:
    out: dict[str, Stacks] = {w: defaultdict(Counter) for w in windows}
    for (team, window, _game, _round, side), found in groupby(
        position_reads.cast_rounds(conn, rows.kept(conn), map_name, windows),
        key=lambda r: (r.team_id, r.window, r.game_id, r.round, r.side),
    ):
        per_area: Counter[tuple[str, str]] = Counter()
        for r in found:
            kind = utility_class(r.ability, r.slot)
            if kind not in ("other", "ultimate"):
                per_area[near(map_name, r.cell) or "", kind] += r.n
        for (area, kind), n in per_area.items():
            if n >= STACK_CASTS:
                out[window][team][side, area, kind] += 1
    return out


# the tested rule (MV-5): defense rounds with 3+ placeables, anywhere on the map
def _read_placeable(
    conn: Connection, map_name: str, windows: list[str]
) -> dict[str, dict[str, int]]:
    out: dict[str, dict[str, int]] = {w: {} for w in windows}
    for team, window, n in position_reads.placeable_rounds(
        conn, rows.kept(conn), map_name, windows, STACK_CASTS
    ):
        out[window][team] = n
    return out


placeable_rounds = per_run(ByWindow(_read_placeable))
side_totals = per_run(ByWindow(_read_totals))
stacks = per_run(ByWindow(_read_stacks))


def prepare(conn: Connection, map_name: str, windows: set[str]) -> None:
    side_totals.prepare(conn, map_name, windows)
    stacks.prepare(conn, map_name, windows)
    placeable_rounds.prepare(conn, map_name, windows)


def build(conn: Connection, team: str, window: str, map_name: str) -> list[StackedRow]:
    totals = side_totals(conn, map_name, window)
    found = stacks(conn, map_name, window).get(team, Counter())
    return [
        StackedRow(
            side=Side(side),
            area=area,
            kind=kind,
            rounds=Share(count=n, total=totals.get((team, side), 0)),
        )
        for (side, area, kind), n in sorted(found.items(), key=lambda kv: (-kv[1], kv[0]))
    ]


def stacked_rounds(conn: Connection, team: str, window: str, map_name: str) -> Share:
    total = side_totals(conn, map_name, window).get((team, Side.defender), 0)
    return Share(count=placeable_rounds(conn, map_name, window).get(team, 0), total=total)
