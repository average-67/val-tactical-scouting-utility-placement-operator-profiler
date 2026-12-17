from collections import defaultdict
from dataclasses import dataclass, field
from functools import cache
from typing import TYPE_CHECKING

from val_scout.core.evidence import Evidence, Rate
from val_scout.core.rules import ECO_LOADOUT, HALF_LOADOUT
from val_scout.dao.build_reads import rounds as round_reads
from val_scout.dao.run_cache import per_run
from val_scout.schemas.enums import BuyKind, Side, Unit
from val_scout.schemas.overview import (
    BuyChain,
    BuyMatchup,
    BuyRecord,
    BuyResults,
    BuyView,
    MapRecord,
    OverviewOut,
    SideRecord,
)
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
    matchups: dict[tuple[str, str], tuple[int, int]] = field(default_factory=dict)
    chains: dict[tuple[bool, bool | None, bool | None], int] = field(default_factory=dict)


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
    for team, window, buy, versus, *won_played in round_reads.buy_matchups(conn, k):
        out[team, window].matchups[buy, versus] = _pair(won_played)
    for team, window, *won_chain, count in round_reads.pistol_chains(conn, k):
        out[team, window].chains[tuple(won_chain)] = int(count)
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


PLAYED_BUYS = (BuyKind.eco, BuyKind.half, BuyKind.full)


def buy_chain(chains: dict[tuple[bool, bool | None, bool | None], int], *, team: bool) -> BuyChain:
    def count(*steps: bool, next_round: int | None = None) -> int:
        return sum(
            n
            for key, n in chains.items()
            if all(a is b for a, b in zip(key, steps, strict=False))
            and (next_round is None or key[next_round] is not None)
        )

    return BuyChain(
        pistol=Rate(x=count(team), n=count(), unit=Unit.rounds),
        conversion=Rate(x=count(team, team), n=count(team, next_round=1), unit=Unit.rounds),
        bonus=Rate(x=count(team, team, team), n=count(team, team, next_round=2), unit=Unit.rounds),
    )


def buy_view(
    matchups: dict[tuple[str, str], tuple[int, int]],
    chains: dict[tuple[bool, bool | None, bool | None], int],
    *,
    team: bool,
) -> BuyView:
    def pairing(buy: BuyKind, versus: BuyKind) -> tuple[int, int]:
        if team:
            return matchups.get((buy, versus), (0, 0))
        won, played = matchups.get((versus, buy), (0, 0))
        return played - won, played

    return BuyView(
        chain=buy_chain(chains, team=team),
        matchups=[
            BuyMatchup(buy=buy, versus=versus, won=_rate(pairing(buy, versus), Unit.rounds))
            for buy in PLAYED_BUYS
            for versus in PLAYED_BUYS
        ],
    )


def build(conn: Connection, team: str, window: str) -> OverviewOut | None:
    r = records(conn).get((team, window))
    if r is None:
        return None
    pool = sorted(r.maps, key=lambda m: (-r.maps[m][1], m))
    x, n = r.series
    return OverviewOut(
        evidence=Evidence.history,
        record=Rate(x=x, n=n, unit=Unit.series) if n else None,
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
        buys=BuyResults(
            team=buy_view(r.matchups, r.chains, team=True),
            opponents=buy_view(r.matchups, r.chains, team=False),
        ),
        rounds=sum(n for _, n in r.rounds.values()),
        maps_played=sum(n for _, n in r.maps.values()),
    )
