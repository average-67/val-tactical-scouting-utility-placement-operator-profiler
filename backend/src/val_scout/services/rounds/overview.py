from collections import Counter, defaultdict
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.numbers.evidence import Share
from val_scout.core.numbers.order import ranked
from val_scout.core.rules import PLANT_EARLY, REGULATION_ROUNDS
from val_scout.dao.reads.games import games_by_id, series_games, side_rounds
from val_scout.dao.reads.rounds import flashes, round_facts, round_results, veto_steps
from val_scout.dao.reads.totals import gun_sources
from val_scout.dao.store import kept
from val_scout.schemas.enums import BuyKind, GunSource, RoundEnd, Side, VetoAction, Weapon
from val_scout.schemas.rounds.overview import (
    BetweenMaps,
    BuyChain,
    BuyRecord,
    BuyShare,
    BuyStyle,
    BuyVs,
    FlashDuels,
    GunFrom,
    MapRecord,
    NextMap,
    OverviewOut,
    RoundEnding,
    SideRecord,
)
from val_scout.services.matches.slices import games_in, league, own
from val_scout.services.rounds.round_strip import ENDED

if TYPE_CHECKING:
    from collections.abc import Iterable

    from val_scout.dao.reads.games import Game
    from val_scout.dao.store import Store
    from val_scout.services.matches.slices import Counted, Pair, Slice

type Chain = tuple[bool, bool | None, bool | None]


class BoughtRound(NamedTuple):
    side: str
    buy: str
    against: str
    won: bool
    operator: bool
    first_kill: bool
    early_plant: bool


@kept
def buy_rounds(store: Store) -> Counted[BoughtRound]:
    facts, by_id = round_facts(store), games_by_id(store)
    out: dict[Pair, Counter[BoughtRound]] = {}
    for (game, team), rounds in facts.items():
        theirs = facts.get((game, by_id[game].opponent(team)), {})
        counted = out[game, team] = Counter()
        for r in rounds.values():
            against = theirs[r.round].buy if r.round in theirs else None
            if r.buy in {None, BuyKind.pistol} or against is None:
                continue
            planted = r.side == Side.attacker and r.planted_at is not None
            bought = BoughtRound(
                side=r.side,
                buy=r.buy,
                against=against,
                won=r.won,
                operator=Weapon.operator in r.weapons,
                first_kill=bool(r.opening_won),
                early_plant=planted and r.planted_at < PLANT_EARLY,
            )
            counted[bought] += 1
    return out


@kept
def side_buys(store: Store) -> Counted[tuple[str, str]]:
    return {
        pair: Counter(
            (r.side, r.buy) for r in rounds.values() if r.buy not in {None, BuyKind.pistol}
        )
        for pair, rounds in round_facts(store).items()
    }


@kept
def buys_won(store: Store) -> Counted[tuple[str | None, bool]]:
    return {
        pair: Counter((r.buy, r.won) for r in rounds.values())
        for pair, rounds in round_facts(store).items()
    }


@kept
def pistol_chains(store: Store) -> Counted[Chain]:
    out: dict[Pair, Counter[Chain]] = {}
    for pair, rounds in round_facts(store).items():
        won = {number: r.won for number, r in rounds.items()}
        out[pair] = Counter(
            (r.won, won.get(number + 1), won.get(number + 2))
            for number, r in rounds.items()
            if r.buy == BuyKind.pistol and number <= REGULATION_ROUNDS
        )
    return out


@kept
def first_duels(store: Store) -> Counted[tuple[bool, bool]]:
    flashed = flashes(store)
    out: dict[Pair, Counter[tuple[bool, bool]]] = defaultdict(Counter)
    for (game, team), rounds in round_facts(store).items():
        for r in rounds.values():
            if r.opening_at is None:
                continue
            duelist = r.opening_killer if r.opening_won else r.opening_victim
            by_mate = any(p != duelist for p, _ in flashed.get((game, r.round, team), ()))
            out[game, team][by_mate, bool(r.opening_won)] += 1
    return out


@kept
def round_ends(store: Store) -> Counted[tuple[str, bool, str]]:
    return {
        pair: Counter((r.side, r.won, ENDED[r.win_type]) for r in rounds if r.win_type)
        for pair, rounds in round_results(store).items()
    }


def _picks_after_lost(store: Store, s: Slice, played: Iterable[Game]) -> Counter[str]:
    out: Counter[str] = Counter()
    for lost in (g for g in played if g.winner != s.team):
        steps = veto_steps(store).get(lost.series, ())
        picked = {m for team, action, m in steps if (team, action) == (s.team, VetoAction.pick)}
        after = [
            g
            for g in series_games(store)[lost.series]
            if g.game_number > lost.game_number and g.map in picked
        ]
        if after:
            out[min(after, key=lambda g: g.game_number).map] += 1
    return out


def series_won(store: Store, team: str, series: int) -> bool:
    return sum(1 if g.winner == team else -1 for g in series_games(store)[series]) > 0


def _series(store: Store, team: str, played: Iterable[Game]) -> Share:
    found = {g.series for g in played}
    return Share(count=sum(series_won(store, team, s) for s in found), total=len(found))


def _half_leads(store: Store, team: str, played: Iterable[Game]) -> Share:
    held = led = 0
    for g in played:
        halves = side_rounds(store).get((g.game, team), ())
        if 2 * sum(r.half_won for r in halves) > sum(r.half_played for r in halves):
            led += 1
            held += g.winner == team
    return Share(count=held, total=led)


def _maps(store: Store, team: str, played: Iterable[Game]) -> list[MapRecord]:
    on: dict[str, list[Game]] = defaultdict(list)
    for g in played:
        on[g.map].append(g)
    return [
        MapRecord(
            map=m,
            maps=Share(count=sum(g.winner == team for g in found), total=len(found)),
            detail=sum(g.detail for g in found),
            rounds=_rounds(store, team, found),
        )
        for m, found in sorted(on.items(), key=lambda kv: (-len(kv[1]), kv[0]))
    ]


def _rounds(store: Store, team: str, played: Iterable[Game], side: Side | None = None) -> Share:
    found = [
        r
        for g in played
        for r in side_rounds(store).get((g.game, team), ())
        if side in {None, r.side}
    ]
    return Share(count=sum(r.won for r in found), total=sum(r.played for r in found))


def _with(c: Counter[tuple], first: object) -> Share:
    return Share(count=c[first, True], total=c[first, True] + c[first, False])


def _overtime(team: str, played: Iterable[Game]) -> Share:
    long = [g for g in played if g.rounds_1 + g.rounds_2 > REGULATION_ROUNDS]
    return Share(count=sum(g.winner == team for g in long), total=len(long))


ATTACK_WINS = (RoundEnd.elimination, RoundEnd.spike)
DEFENCE_WINS = (RoundEnd.elimination, RoundEnd.defuse, RoundEnd.time)


def _endings(mine: Counter[tuple], rest: Counter[tuple]) -> list[RoundEnding]:
    def ends(side: Side, *, won: bool) -> tuple[RoundEnd, ...]:
        return ATTACK_WINS if won == (side == Side.attacker) else DEFENCE_WINS

    def share(found: Counter[tuple], side: Side, ended: RoundEnd, *, won: bool) -> Share:
        total = sum(found[side, won, e] for e in ends(side, won=won))
        return Share(count=found[side, won, ended], total=total)

    return [
        RoundEnding(
            side=side,
            won=won,
            ended=ended,
            rounds=share(mine, side, ended, won=won),
            league=share(rest, side, ended, won=won),
        )
        for side in Side
        for won in (True, False)
        for ended in ends(side, won=won)
    ]


def _guns_from(mine: Counter[str], rest: Counter[str]) -> list[GunFrom]:
    known, league_known = (sum(found[g] for g in GunSource) for found in (mine, rest))
    return [
        GunFrom(
            source=source,
            guns=Share(count=mine[source], total=known),
            league=Share(count=rest[source], total=league_known),
        )
        for source in GunSource
        if known
    ]


def buy_chain(chains: Counter[Chain]) -> BuyChain:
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


def _buy_mix(mine: Counter[tuple], rest: Counter[tuple]) -> list[BuyShare]:
    out = []
    for side in Side:
        n = sum(v for (s, _), v in mine.items() if s == side)
        others = sum(v for (s, _), v in rest.items() if s == side)
        out += [
            BuyShare(
                side=side,
                buy=b,
                rounds=Share(count=mine[side, b], total=n),
                league=Share(count=rest[side, b], total=others),
            )
            for b in BuyKind
            if b != BuyKind.pistol
        ]
    return out


BOUGHT = (BuyKind.eco, BuyKind.half, BuyKind.full)


def _rate(found: Counter[BoughtRound], did: str) -> Share:
    return Share(count=sum(n for r, n in found.items() if getattr(r, did)), total=found.total())


def _only(found: Counter[BoughtRound], **wanted: str) -> Counter[BoughtRound]:
    return Counter(
        {r: n for r, n in found.items() if all(getattr(r, k) == v for k, v in wanted.items())}
    )


def _buy_vs(mine: Counter[BoughtRound], rest: Counter[BoughtRound]) -> list[BuyVs]:
    return [
        BuyVs(
            buy=b,
            against=a,
            won=_rate(_only(mine, buy=b, against=a), "won"),
            league=_rate(_only(rest, buy=b, against=a), "won"),
        )
        for b in BOUGHT
        for a in BOUGHT
    ]


def _buy_style(mine: Counter[BoughtRound], rest: Counter[BoughtRound]) -> list[BuyStyle]:
    out = []
    for b in BOUGHT:
        ours, theirs = _only(mine, buy=b), _only(rest, buy=b)
        attack = {"side": Side.attacker}
        out.append(
            BuyStyle(
                buy=b,
                won=_rate(ours, "won"),
                first_kill=_rate(ours, "first_kill"),
                early_plant=_rate(_only(ours, **attack), "early_plant"),
                operator=_rate(ours, "operator"),
                league_won=_rate(theirs, "won"),
                league_first_kill=_rate(theirs, "first_kill"),
                league_early_plant=_rate(_only(theirs, **attack), "early_plant"),
                league_operator=_rate(theirs, "operator"),
            )
        )
    return out


def build(store: Store, s: Slice) -> OverviewOut | None:
    played = games_in(store, s)
    if not played:
        return None
    buys, duels = own(store, buys_won, s), own(store, first_duels, s)
    mine, rest = own(store, buy_rounds, s), league(store, buy_rounds, s)
    after_lost = _picks_after_lost(store, s, played)
    maps = _maps(store, s.team, played)
    return OverviewOut(
        record=_series(store, s.team, played),
        maps=maps,
        economy=[BuyRecord(buy=b, won=_with(buys, b)) for b in BuyKind],
        sides=[SideRecord(side=sd, rounds=_rounds(store, s.team, played, sd)) for sd in Side],
        endings=_endings(own(store, round_ends, s), league(store, round_ends, s)),
        overtime=_overtime(s.team, played),
        guns_from=_guns_from(own(store, gun_sources, s), league(store, gun_sources, s)),
        pistol=buy_chain(own(store, pistol_chains, s)),
        between_maps=BetweenMaps(
            after_lost_map_pick=[
                NextMap(map=m, rate=Share(count=n, total=after_lost.total()))
                for m, n in ranked(after_lost)
            ],
            half_lead_held=_half_leads(store, s.team, played),
        ),
        buy_mix=_buy_mix(own(store, side_buys, s), league(store, side_buys, s)),
        buy_vs=_buy_vs(mine, rest),
        buy_style=_buy_style(mine, rest),
        duels=FlashDuels(
            with_flash=_with(duels, first=True), without_flash=_with(duels, first=False)
        ),
        rounds=sum(m.rounds.total for m in maps),
    )
