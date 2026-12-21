from collections import Counter, defaultdict
from dataclasses import dataclass, field
from functools import cache
from typing import TYPE_CHECKING

from val_scout.core.evidence import Share
from val_scout.dao.build_reads import rounds as round_reads
from val_scout.dao.run_cache import per_run
from val_scout.schemas.enums import BuyKind, Side
from val_scout.schemas.overview import (
    BetweenMaps,
    BuyChain,
    BuyRecord,
    BuyShare,
    BuyStyle,
    BuyVs,
    FlashDuels,
    MapRecord,
    NextMap,
    OverviewOut,
    SideRecord,
)
from val_scout.services import rows

if TYPE_CHECKING:
    from collections.abc import Callable

    from sqlalchemy import Connection, Table


@dataclass
class Record:
    maps: dict[str, tuple[int, int]] = field(default_factory=dict)  # map -> (won, played)
    rounds: dict[str, tuple[int, int]] = field(default_factory=dict)  # map -> (won, played)
    detail: dict[str, int] = field(default_factory=dict)  # map -> maps with round detail
    series: tuple[int, int] = (0, 0)  # (won, played)
    buys: dict[str, tuple[int, int]] = field(default_factory=dict)  # buy -> (won, played)
    sides: dict[str, tuple[int, int]] = field(default_factory=dict)  # side -> (won, played)
    chains: dict[tuple[bool, bool | None, bool | None], int] = field(default_factory=dict)
    after_lost: dict[str, int] = field(
        default_factory=dict
    )  # map -> times it was their next pick after a lost map
    half_lead: tuple[int, int] = (0, 0)  # (won, maps led after the first half)
    side_buys: Counter[tuple[str, str]] = field(default_factory=Counter)  # (side, buy) -> rounds
    # (side, buy, against, won, operator, first kill, early plant) -> rounds
    buy_rounds: Counter[tuple] = field(default_factory=Counter)
    duels: dict[bool, tuple[int, int]] = field(
        default_factory=dict
    )  # flashed -> (first duels won, first duels)


def _pair(won_played: list) -> tuple[int, int]:
    return int(won_played[0] or 0), int(won_played[1])


def _picks_after_lost(conn: Connection, k: Table, out: dict[tuple[str, str], Record]) -> None:
    first: dict[tuple[str, str, str], tuple[int, str]] = {}
    for team, window, game, number, m in round_reads.picks_after_lost(conn, k):
        found = first.get((team, window, game))
        if found is None or number < found[0]:
            first[team, window, game] = (number, m)
    for (team, window, _), (_, m) in first.items():
        after = out[team, window].after_lost
        after[m] = after.get(m, 0) + 1


def _side_buys(conn: Connection, k: Table, out: dict[tuple[str, str], Record]) -> None:
    for team, window, side, buy, n in round_reads.side_buys(conn, k):
        out[team, window].side_buys[side, buy] += int(n)
    for team, window, *key, n in round_reads.buy_rounds(conn, k):
        out[team, window].buy_rounds[tuple(key)] += int(n)


@per_run
@cache
def records(conn: Connection) -> dict[tuple[str, str], Record]:
    out: dict[tuple[str, str], Record] = defaultdict(Record)
    k = rows.kept(conn)
    for team, window, m, *won_played in round_reads.map_records(conn, k):
        out[team, window].maps[m] = _pair(won_played)
    for team, window, m, n in round_reads.map_counts(conn, k):
        out[team, window].detail[m] = int(n)
    for team, window, m, *won_played in round_reads.round_records(conn, k):
        out[team, window].rounds[m] = _pair(won_played)
    for team, window, buy, *won_played in round_reads.buy_records(conn, k):
        out[team, window].buys[buy] = _pair(won_played)
    _side_buys(conn, k, out)
    for team, window, side, *won_played in round_reads.side_records(conn, k):
        out[team, window].sides[side] = _pair(won_played)
    for team, window, *won_chain, count in round_reads.pistol_chains(conn, k):
        out[team, window].chains[tuple(won_chain)] = int(count)
    _picks_after_lost(conn, k, out)
    for team, window, won in round_reads.half_leads(conn, k):
        x, n = out[team, window].half_lead
        out[team, window].half_lead = (x + bool(won), n + 1)
    for team, window, won, flashed, n in round_reads.first_duels(conn, k):
        x, total = out[team, window].duels.get(bool(flashed), (0, 0))
        out[team, window].duels[bool(flashed)] = (x + n * bool(won), total + n)
    for team, window, x, n in round_reads.series_records(conn, k):
        out[team, window].series = (x, n)
    return out


def _rate(won_played: tuple[int, int]) -> Share:
    return Share(count=won_played[0], total=won_played[1])


def buy_chain(chains: dict[tuple[bool, bool | None, bool | None], int]) -> BuyChain:
    def count(*steps: bool, next_round: int | None = None) -> int:
        return sum(
            n
            for key, n in chains.items()
            if all(a is b for a, b in zip(key, steps, strict=False))
            and (next_round is None or key[next_round] is not None)
        )

    return BuyChain(
        pistol=Share(count=count(True), total=count()),
        conversion=Share(count=count(True, True), total=count(True, next_round=1)),
        bonus=Share(count=count(True, True, True), total=count(True, True, next_round=2)),
    )


# (window) -> (side, buy) -> rounds, over every team
@per_run
@cache
def league_buys(conn: Connection) -> dict[str, Counter[tuple[str, str]]]:
    out: dict[str, Counter[tuple[str, str]]] = defaultdict(Counter)
    for (_, window), r in records(conn).items():
        out[window].update(r.side_buys)
    return out


def _buy_mix(mine: Counter[tuple[str, str]], everyone: Counter[tuple[str, str]]) -> list[BuyShare]:
    rest = everyone - mine
    out = []
    for side in Side:
        n = sum(v for (s, _), v in mine.items() if s == side)
        league = sum(v for (s, _), v in rest.items() if s == side)
        out += [
            BuyShare(
                side=side,
                buy=b,
                rounds=Share(count=mine[side, b], total=n),
                league=Share(count=rest[side, b], total=league),
            )
            for b in BuyKind
            if b != BuyKind.pistol
        ]
    return out


@per_run
@cache
def league_buy_rounds(conn: Connection) -> dict[str, Counter[tuple]]:
    out: dict[str, Counter[tuple]] = defaultdict(Counter)
    for (_, window), r in records(conn).items():
        out[window].update(r.buy_rounds)
    return out


BOUGHT = (BuyKind.eco, BuyKind.half, BuyKind.full)


def _won(c: Counter[tuple], keep: Callable[[tuple], bool]) -> Share:
    found = [(key, n) for key, n in c.items() if keep(key)]
    return Share(count=sum(n for key, n in found if key[3]), total=sum(n for _, n in found))


def _buy_vs(mine: Counter[tuple], everyone: Counter[tuple]) -> list[BuyVs]:
    rest = everyone - mine
    return [
        BuyVs(
            buy=b,
            against=a,
            won=_won(mine, lambda key, b=b, a=a: key[1] == b and key[2] == a),
            league=_won(rest, lambda key, b=b, a=a: key[1] == b and key[2] == a),
        )
        for b in BOUGHT
        for a in BOUGHT
    ]


# rounds of one buy with flag i set: 3 won, 4 Operator, 5 first kill, 6 early plant
def _flag(c: Counter[tuple], buy: str, i: int, *, attack: bool = False) -> Share:
    found = [
        (key, n)
        for key, n in c.items()
        if key[1] == buy and (not attack or key[0] == Side.attacker)
    ]
    return Share(count=sum(n for key, n in found if key[i]), total=sum(n for _, n in found))


def _buy_style(mine: Counter[tuple], everyone: Counter[tuple]) -> list[BuyStyle]:
    rest = everyone - mine
    return [
        BuyStyle(
            buy=b,
            won=_flag(mine, b, 3),
            first_kill=_flag(mine, b, 5),
            early_plant=_flag(mine, b, 6, attack=True),
            operator=_flag(mine, b, 4),
            league_won=_flag(rest, b, 3),
            league_first_kill=_flag(rest, b, 5),
            league_early_plant=_flag(rest, b, 6, attack=True),
            league_operator=_flag(rest, b, 4),
        )
        for b in BOUGHT
    ]


def build(conn: Connection, team: str, window: str) -> OverviewOut | None:
    r = records(conn).get((team, window))
    if r is None:
        return None
    pool = sorted(r.maps, key=lambda m: (-r.maps[m][1], m))
    x, n = r.series
    return OverviewOut(
        record=Share(count=x, total=n) if n else None,
        maps=[
            MapRecord(
                map=m,
                maps=_rate(r.maps[m]),
                detail=r.detail.get(m, 0),
                rounds=_rate(r.rounds.get(m, (0, 0))),
            )
            for m in pool
        ],
        economy=[BuyRecord(buy=b, won=_rate(r.buys.get(b, (0, 0)))) for b in BuyKind],
        sides=[SideRecord(side=sd, rounds=_rate(r.sides.get(sd, (0, 0)))) for sd in Side],
        pistol=buy_chain(r.chains),
        between_maps=BetweenMaps(
            after_lost_map_pick=[
                NextMap(map=m, count=c, total=sum(r.after_lost.values()))
                for m, c in sorted(r.after_lost.items(), key=lambda p: (-p[1], p[0]))
            ],
            half_lead_held=_rate(r.half_lead),
        ),
        buy_mix=_buy_mix(r.side_buys, league_buys(conn)[window]),
        buy_vs=_buy_vs(r.buy_rounds, league_buy_rounds(conn)[window]),
        buy_style=_buy_style(r.buy_rounds, league_buy_rounds(conn)[window]),
        duels=FlashDuels(
            with_flash=_rate(r.duels.get(True, (0, 0))),
            without_flash=_rate(r.duels.get(False, (0, 0))),
        ),
        rounds=sum(n for _, n in r.rounds.values()),
        maps_played=sum(n for _, n in r.maps.values()),
    )
