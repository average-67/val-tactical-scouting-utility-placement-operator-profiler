from collections import Counter, defaultdict
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.map import callouts
from val_scout.core.map.floor import cell_at, inside
from val_scout.core.numbers.evidence import Share
from val_scout.core.numbers.order import ranked
from val_scout.core.rules import STAND_SECONDS
from val_scout.dao.reads.events import hits, kills, loadouts, stands
from val_scout.dao.reads.games import games_by_id, handles
from val_scout.dao.reads.rounds import round_facts
from val_scout.dao.store import kept
from val_scout.schemas.enums import BuyKind, Side, Weapon
from val_scout.schemas.matches.history import MapDuel, MapPlayer
from val_scout.schemas.players import (
    ClutchKind,
    Fights,
    GunPick,
    GunWin,
    SideFights,
    Trade,
)
from val_scout.services.fights.fight_rounds import (
    MOST,
    Tally,
    avenges,
    by_round,
    opens,
    player_games,
)
from val_scout.services.matches.slices import detail_games, league, own

if TYPE_CHECKING:
    from val_scout.dao.reads.events import Kill
    from val_scout.dao.reads.games import Seat
    from val_scout.dao.store import Store
    from val_scout.services.fights.fight_rounds import PlayerGame
    from val_scout.services.matches.slices import Counted, Pair, Slice


class Line:
    def __init__(self) -> None:
        self.total = Tally()
        self.sides: dict[str, Tally] = defaultdict(Tally)
        self.guns: Counter[tuple[str, str]] = Counter()

    def add(self, pg: PlayerGame) -> None:
        self.total.add(pg.total)
        for side, tally in pg.sides.items():
            self.sides[side].add(tally)
        self.guns.update(pg.guns)


def _line(store: Store, s: Slice, player: int) -> Line:
    line = Line()
    for g in detail_games(store, s):
        if found := player_games(store, g.game).get((s.team, player)):
            line.add(found)
    return line


def tally(store: Store, played: list[Seat]) -> Tally:
    total = Tally()
    for seat in played:
        if found := player_games(store, seat.game).get((seat.team, seat.player)):
            total.add(found.total)
    return total


def _guns_out(c: Counter[tuple[str, str]], rounds: int) -> list[GunPick]:
    out = []
    for kind in ("rifle", "pistol", "sniper"):
        mine = {w: n for (k, w), n in c.items() if k == kind}
        total = rounds if kind == "sniper" else sum(mine.values())
        out += [
            GunPick(kind=kind, weapon=w, rounds=Share(count=n, total=total))
            for w, n in sorted(mine.items(), key=lambda kv: (-kv[1], kv[0]))
        ]
    return out


def _clutches(c: Counter[str]) -> list[ClutchKind]:
    return [
        ClutchKind(against=a, won=Share(count=c[f"clutch_won:{a}"], total=c[f"clutch:{a}"]))
        for a in range(1, MOST + 1)
        if c[f"clutch:{a}"]
    ]


class PlayerFights(NamedTuple):
    fights: Fights
    sides: list[SideFights]
    guns: list[GunPick]
    clutches: list[ClutchKind]


def _by_prefix(c: Counter[str], prefix: str) -> list[tuple[str, int]]:
    found = [(k.removeprefix(prefix), n) for k, n in c.items() if k.startswith(prefix)]
    return sorted(found, key=lambda kv: (-kv[1], kv[0]))


def _trades_out(names: dict[int, str], c: Counter[str]) -> list[Trade]:
    return [
        Trade(teammate=names[int(p)], traded=Share(count=n, total=c["deaths"]))
        for p, n in _by_prefix(c, "traded_by:")
        if int(p) in names
    ]


@kept
def sites(store: Store) -> Counted[tuple[int, str]]:
    out: dict[Pair, Counter[tuple[int, str]]] = {}
    for (game, team), found in stands(store).items():
        name = games_by_id(store)[game].map
        counted = out[game, team] = Counter()
        for stand in found:
            at = stand.at(STAND_SECONDS)
            if stand.side != Side.defender or not inside(*at):
                continue
            if site := callouts.nearest_site(name, cell_at(*at)):
                counted[stand.player, site] += 1
    return out


def site_held(store: Store, s: Slice, player: int) -> tuple[str, Share] | None:
    stood = {at: n for (p, at), n in own(store, sites, s).items() if p == player}
    if not stood:
        return None
    site = min(stood, key=lambda at: (-stood[at], at))
    return site, Share(count=stood[site], total=sum(stood.values()))


def build(store: Store, s: Slice, player: int) -> PlayerFights | None:
    line = _line(store, s, player)
    if not line.total.c["rounds"]:
        return None
    return PlayerFights(
        fights=line.total.out(),
        sides=[SideFights(side=sd, fights=line.sides[sd].out()) for sd in Side if sd in line.sides],
        guns=_guns_out(line.guns, line.total.c["rounds"]),
        clutches=_clutches(line.total.c),
    )


def trades(store: Store, s: Slice, player: int, mates: dict[int, str]) -> tuple[int, list[Trade]]:
    counted = _line(store, s, player).total.c
    return counted["deaths"], _trades_out(mates, counted)


def map_players(store: Store, game: int, team: str) -> list[MapPlayer]:
    names = handles(store)
    found = [
        MapPlayer(
            name=names[player],
            agent=pg.agent,
            rounds=pg.total.c["rounds"],
            kills=pg.total.c["kills"],
            deaths=pg.total.c["deaths"],
            assists=pg.total.c["assists"],
            damage=pg.total.c["damage"],
        )
        for (side, player), pg in player_games(store, game).items()
        if side == team
    ]
    return sorted(found, key=lambda p: (-p.kills, p.name))


type Duels = Counter[tuple[int, int, str]]

DUEL_COUNTS = (
    "kills",
    "deaths",
    "first_kills",
    "first_deaths",
    "operator_kills",
    "operator_deaths",
    "trade_kills",
    "trade_deaths",
    "damage",
    "damage_taken",
)


def _kinds(kill: Kill, first: Kill | None, found: list[Kill]) -> list[str]:
    kinds = [""]
    if kill is first:
        kinds.append("first_")
    if kill.weapon == Weapon.operator:
        kinds.append("operator_")
    if avenges(kill, found):
        kinds.append("trade_")
    return kinds


def _duels(store: Store, game: int, team: str) -> Duels:
    out: Duels = Counter()
    for found in by_round(kills(store).get(game, ())).values():
        first = next(filter(opens, found), None)
        for kill in found:
            if kill.killer_team == kill.victim_team:
                continue
            for kind in _kinds(kill, first, found):
                if kill.killer_team == team:
                    out[kill.killer, kill.victim, f"{kind}kills"] += 1
                else:
                    out[kill.victim, kill.killer, f"{kind}deaths"] += 1
    for side in games_by_id(store)[game].teams:
        for hit in hits(store).get((game, side), ()):
            if side == team:
                out[hit.attacker, hit.victim, "damage"] += hit.amount
            else:
                out[hit.victim, hit.attacker, "damage_taken"] += hit.amount
    return out


def map_duels(store: Store, game: int, team: str) -> list[MapDuel]:
    names, c = handles(store), _duels(store, game, team)
    pairs = sorted(
        {(a, b) for a, b, _ in c}, key=lambda p: (names[p[0]], -c[*p, "kills"], names[p[1]])
    )
    return [
        MapDuel(player=names[a], against=names[b], **{w: c[a, b, w] for w in DUEL_COUNTS})
        for a, b in pairs
    ]


type Held = tuple[str, str, bool]

GUN_BUYS = (BuyKind.full, BuyKind.half, BuyKind.pistol)


@kept
def held_guns(store: Store) -> Counted[Held]:
    out: dict[Pair, Counter[Held]] = {}
    facts = round_facts(store)
    for pair, found in loadouts(store).items():
        counted = out[pair] = Counter()
        for held in found:
            buy = facts[pair][held.round].buy
            gun = held.sidearm if buy == BuyKind.pistol else held.weapon
            if buy == BuyKind.half:
                gun = held.weapon or held.sidearm
            if gun and buy in GUN_BUYS:
                counted[buy, gun, bool(held.won)] += 1
    return out


def _of(c: Counter[Held], buy: str, gun: str | None = None) -> tuple[int, int]:
    found = [(k, n) for k, n in c.items() if k[0] == buy and gun in {None, k[1]}]
    return sum(n for k, n in found if k[2]), sum(n for _, n in found)


def gun_wins(store: Store, s: Slice) -> list[GunWin]:
    mine, rest = own(store, held_guns, s), league(store, held_guns, s)
    out = []
    for buy in GUN_BUYS:
        _, n = _of(mine, buy)
        _, league_n = _of(rest, buy)
        guns: Counter[str] = Counter()
        for (b, gun, _), count in mine.items():
            if b == buy:
                guns[gun] += count
        for gun, _ in ranked(guns):
            won, held = _of(mine, buy, gun)
            league_won, league_held = _of(rest, buy, gun)
            out.append(
                GunWin(
                    weapon=gun,
                    buy=buy,
                    held=Share(count=held, total=n),
                    won=Share(count=won, total=held),
                    league_held=Share(count=league_held, total=league_n),
                    league_won=Share(count=league_won, total=league_held),
                )
            )
    return out
