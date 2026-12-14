from collections import defaultdict
from dataclasses import dataclass, field
from functools import cache
from typing import TYPE_CHECKING

from val_scout.core.evidence import Evidence, Rate
from val_scout.core.floor import keep_group
from val_scout.core.rules import ECO_LOADOUT, HALF_LOADOUT
from val_scout.dao.build_reads import rounds as round_reads
from val_scout.dao.run_cache import per_run
from val_scout.schemas.enums import BuyKind, Side, Unit
from val_scout.schemas.overview import BuyRecord, MapRecord, OverviewOut, SideRecord
from val_scout.services import rows

if TYPE_CHECKING:
    from sqlalchemy import Connection


@dataclass
class Record:
    maps: dict[str, tuple[int, int]] = field(default_factory=dict)  # map -> (won, played)
    rounds: dict[str, tuple[int, int]] = field(default_factory=dict)  # map -> (won, played)
    series: tuple[int, int] = (0, 0)  # (won, played)
    buys: dict[str, tuple[int, int]] = field(default_factory=dict)  # buy -> (won, played)
    sides: dict[str, tuple[int, int]] = field(default_factory=dict)  # side -> (won, played)


def _pair(won_played: list) -> tuple[int, int]:
    return int(won_played[0] or 0), int(won_played[1])


@per_run
@cache
def records(conn: Connection) -> dict[tuple[str, str], Record]:
    out: dict[tuple[str, str], Record] = defaultdict(Record)
    k = rows.kept(conn)
    for team, window, m, *won_played in round_reads.map_records(conn, k):
        out[team, window].maps[m] = _pair(won_played)
    for team, window, m, *won_played in round_reads.round_records(conn, k):
        out[team, window].rounds[m] = _pair(won_played)
    for team, window, buy, *won_played in round_reads.buy_records(conn, k):
        out[team, window].buys[buy] = _pair(won_played)
    for team, window, side, *won_played in round_reads.side_records(conn, k):
        out[team, window].sides[side] = _pair(won_played)
    for team, window, x, n in round_reads.series_records(conn, k):
        out[team, window].series = (x, n)
    return out


# the credit bounds of each buy kind: the rule in `ingest/build.py`, shown to the coach
BOUNDS = {
    BuyKind.pistol: (None, None),
    BuyKind.eco: (0, ECO_LOADOUT),
    BuyKind.half: (ECO_LOADOUT, HALF_LOADOUT),
    BuyKind.full: (HALF_LOADOUT, None),
}


def _rate(won_played: tuple[int, int], unit: Unit) -> Rate:
    return Rate(x=won_played[0], n=won_played[1], unit=unit)


def build(conn: Connection, team: str, window: str) -> OverviewOut | None:
    r = records(conn).get((team, window))
    if r is None:
        return None
    pool = sorted(r.maps, key=lambda m: (-r.maps[m][1], m))
    x, n = r.series
    return OverviewOut(
        evidence=Evidence.history,
        # a series record over one series is that series: hidden
        record=(
            Rate(x=x, n=n, unit=Unit.series)
            if keep_group(n)
            else Rate(x=0, n=0, unit=Unit.series, hidden=True)
            if n
            else None
        ),
        maps=[
            MapRecord(
                map=m,
                maps=_rate(r.maps[m], Unit.maps),
                rounds=_rate(r.rounds.get(m, (0, 0)), Unit.rounds),
            )
            for m in pool
        ],
        economy=[
            BuyRecord(
                buy=b,
                won=_rate(r.buys.get(b, (0, 0)), Unit.rounds),
                loadout_from=lo,
                loadout_below=hi,
            )
            for b, (lo, hi) in BOUNDS.items()
        ],
        sides=[
            SideRecord(side=sd, rounds=_rate(r.sides.get(sd, (0, 0)), Unit.rounds)) for sd in Side
        ],
        rounds=sum(n for _, n in r.rounds.values()),
        maps_played=sum(n for _, n in r.maps.values()),
    )
