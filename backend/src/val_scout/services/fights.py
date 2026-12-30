from collections import Counter, defaultdict
from functools import cache
from itertools import product
from typing import TYPE_CHECKING

from val_scout.core import callouts
from val_scout.core.evidence import Share
from val_scout.dao.build_reads import fights as fight_reads
from val_scout.dao.run_cache import per_run
from val_scout.schemas.enums import BuyKind, Side
from val_scout.schemas.history import MapDuel, MapPlayer
from val_scout.schemas.players import (
    BigRounds,
    ClutchKind,
    Fights,
    GunPick,
    GunWin,
    MapFights,
    Multikill,
    SideFights,
    Trade,
    WeaponKills,
)
from val_scout.services import rows
from val_scout.services.fight_rounds import (
    PlayerGame,
    Tally,
    avenges,
    kills_by_round,
    opens,
    player_games,
)

if TYPE_CHECKING:
    from sqlalchemy import Connection

    from val_scout.services.fight_rounds import Kill


class Line:
    def __init__(self) -> None:
        self.total = Tally()
        self.sides: dict[str, Tally] = defaultdict(Tally)
        self.agents: dict[str, Tally] = defaultdict(Tally)
        self.agent_maps: dict[str, Counter[bool]] = defaultdict(Counter)
        self.maps: dict[str, Tally] = defaultdict(Tally)
        self.map_won: dict[str, Counter[bool]] = defaultdict(Counter)
        self.map_agents: dict[str, Counter[str]] = defaultdict(Counter)
        self.guns: Counter[tuple[str, str]] = Counter()
        self.held: Counter[tuple[str, str, bool]] = Counter()

    def add(self, m: str, pg: PlayerGame, *, won: bool) -> None:
        self.total.add(pg.total)
        for side, tally in pg.sides.items():
            self.sides[side].add(tally)
        if pg.agent:
            self.agents[pg.agent].add(pg.total)
            self.agent_maps[pg.agent][won] += 1
            self.map_agents[m][pg.agent] += 1
        self.maps[m].add(pg.total)
        self.map_won[m][won] += 1
        self.guns.update(pg.guns)
        self.held.update(pg.held)


type Slice = tuple[str, str, str]  # team, window, map ("" for all maps)


# slice -> (game, map, won) of its kept maps
@per_run
@cache
def slice_games(conn: Connection) -> dict[Slice, list[tuple[str, str, bool]]]:
    out: dict[Slice, list[tuple[str, str, bool]]] = defaultdict(list)
    for game, team, window, m, won in fight_reads.kept_maps(conn, rows.kept(conn)):
        for at in ("", m):
            out[team, window, at].append((game, m, bool(won)))
    return out


# counted when asked: the lines of every slice at once took most of the export's memory
def _line(conn: Connection, key: Slice, player: str) -> Line:
    line, played = Line(), player_games(conn)
    for game, m, won in slice_games(conn).get(key, []):
        if found := played.get((game, key[0], player)):
            line.add(m, found, won=won)
    return line


def _share(c: Counter[bool]) -> Share:
    return Share(count=c[True], total=c[True] + c[False])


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


def _big_rounds(line: Line) -> BigRounds:
    c, n = line.total.c, line.total.c["rounds"]
    side = {s: line.sides[s].c["rounds"] for s in ("attacker", "defender")}
    return BigRounds(
        multikills=[
            Multikill(kills=k, rounds=Share(count=c[f"multi:{k}"], total=n))
            for k in range(2, 6)
            if c[f"multi:{k}"]
        ],
        clutches=[
            ClutchKind(against=a, won=Share(count=c[f"clutch_won:{a}"], total=c[f"clutch:{a}"]))
            for a in range(1, 6)
            if c[f"clutch:{a}"]
        ],
        plants=Share(count=c["plants"], total=side["attacker"]),
        defuses=Share(count=c["defuses"], total=side["defender"]),
    )


class PlayerFights:
    def __init__(self, fights: Fights, sides: list[SideFights], maps: list[MapFights]) -> None:
        self.fights, self.sides, self.maps = fights, sides, maps
        self.guns: list[GunPick] = []
        self.weapon_kills: list[WeaponKills] = []
        self.trades: list[Trade] = []
        self.agents: dict[str, tuple[Share, Fights]] = {}
        self.big_rounds: BigRounds | None = None


def _by_prefix(c: Counter[str], prefix: str) -> list[tuple[str, int]]:
    found = [(k.removeprefix(prefix), n) for k, n in c.items() if k.startswith(prefix)]
    return sorted(found, key=lambda kv: (-kv[1], kv[0]))


def _kills_out(names: dict[str, str], c: Counter[str]) -> tuple[list[WeaponKills], list[Trade]]:
    weapons = [
        WeaponKills(weapon=w, kills=Share(count=n, total=c["kills"]))
        for w, n in _by_prefix(c, "weapon:")
    ]
    trades = [
        Trade(teammate=names[p], traded=Share(count=n, total=c["deaths"]))
        for p, n in _by_prefix(c, "traded_by:")
        if p in names
    ]
    return weapons, trades


# (team, window, map, player) -> the sites he stood nearest on defence, in rounds
@per_run
@cache
def sites(conn: Connection) -> dict[tuple[str, str, str, str], Counter[str]]:
    out: dict[tuple[str, str, str, str], Counter[str]] = defaultdict(Counter)
    for team, window, m, player, at, n in fight_reads.defence_cells(conn, rows.kept(conn)):
        site = callouts.nearest_site(m, at)
        if site:
            out[team, window, m, player][site] += n
    return out


def _top(c: Counter[str]) -> tuple[str, int] | None:
    return min(c.items(), key=lambda kv: (-kv[1], kv[0])) if c else None


def _map_line(conn: Connection, key: tuple[str, str, str], line: Line, m: str) -> MapFights:
    team, window, player = key
    agent = _top(line.map_agents[m])
    stood = sites(conn).get((team, window, m, player), Counter())
    site = _top(stood)
    return MapFights(
        map=m,
        won=_share(line.map_won[m]),
        agent=agent[0] if agent else None,
        agent_maps=agent[1] if agent else 0,
        fights=line.maps[m].out(),
        site=site[0] if site else None,
        site_rounds=Share(count=site[1], total=stood.total()) if site else None,
    )


def build(
    conn: Connection, team: str, window: str, player: str, map_name: str | None
) -> PlayerFights | None:
    line = _line(conn, (team, window, map_name or ""), player)
    if not line.total.c["rounds"]:
        return None
    order = sorted(line.maps, key=lambda m: (-line.map_won[m].total(), m))
    maps = [_map_line(conn, (team, window, player), line, m) for m in order]
    sides = [
        SideFights(side=s, fights=line.sides[s.value].out()) for s in Side if s.value in line.sides
    ]
    out = PlayerFights(line.total.out(), sides, maps)
    out.guns = _guns_out(line.guns, line.total.c["rounds"])
    names = rows.lineup(conn, team, window)
    out.weapon_kills, out.trades = _kills_out(names, line.total.c)
    out.agents = {a: (_share(line.agent_maps[a]), t.out()) for a, t in line.agents.items()}
    out.big_rounds = _big_rounds(line)
    return out


# (team, game) -> the team's players on the map, most kills first (ties by name)
@per_run
@cache
def map_players(conn: Connection) -> dict[tuple[str, str], list[MapPlayer]]:
    names = rows.handles(conn)
    out: dict[tuple[str, str], list[MapPlayer]] = defaultdict(list)
    for (game, team, player), pg in player_games(conn).items():
        if player not in names:
            continue
        f = pg.total.c
        out[team, game].append(
            MapPlayer(
                name=names[player],
                agent=pg.agent,
                rounds=f["rounds"],
                kills=f["kills"],
                deaths=f["deaths"],
                assists=f["assists"],
                damage=f["damage"],
            )
        )
    for found in out.values():
        found.sort(key=lambda p: (-p.kills, p.name))
    return out


type Duels = dict[tuple[str, str], Counter[tuple[str, str, str]]]


def _duel_kills(
    names: dict[str, str], found: dict[tuple[str, int], list[Kill]], out: Duels
) -> None:
    for (game, _), kills in found.items():
        opened = False
        for kill in kills:
            t, killer, kt, victim, vt, weapon = kill
            if kt == vt or killer not in names or victim not in names:
                continue
            kinds = [""]
            if not opened and opens(t, kt, vt):
                opened = True
                kinds.append("first_")
            if weapon == "operator":
                kinds.append("operator_")
            if avenges(kill, kills):
                kinds.append("trade_")
            for kind in kinds:
                out[kt, game][killer, victim, f"{kind}kills"] += 1
                out[vt, game][victim, killer, f"{kind}deaths"] += 1


# (team, game) -> the team's duels on the map: kills of each kind and damage, each way
@per_run
@cache
def map_duels(conn: Connection) -> dict[tuple[str, str], list[MapDuel]]:
    names, k = rows.handles(conn), rows.kept(conn)
    tally: Duels = defaultdict(Counter)
    _duel_kills(names, kills_by_round(conn, k), tally)
    for game, hitter, ht, victim, vt, amount in fight_reads.duel_damage(conn, k):
        if hitter in names and victim in names:
            tally[ht, game][hitter, victim, "damage"] += int(amount)
            tally[vt, game][victim, hitter, "damage_taken"] += int(amount)
    out: dict[tuple[str, str], list[MapDuel]] = {}
    for key, c in tally.items():
        pairs = sorted(
            {(a, b) for a, b, _ in c}, key=lambda p: (names[p[0]], -c[*p, "kills"], names[p[1]])
        )
        out[key] = [
            MapDuel(
                player=names[a],
                against=names[b],
                **{
                    w: c[a, b, w]
                    for w in (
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
                },
            )
            for a, b in pairs
        ]
    return out


# (game, team) -> (buy, gun, won) -> player-rounds
@per_run
@cache
def team_held(conn: Connection) -> dict[tuple[str, str], Counter[tuple[str, str, bool]]]:
    out: dict[tuple[str, str], Counter[tuple[str, str, bool]]] = defaultdict(Counter)
    for (game, team, _), found in player_games(conn).items():
        out[game, team].update(found.held)
    return out


# (buy, gun, won) -> player-rounds
@per_run
@cache
def held_guns(conn: Connection) -> dict[Slice, Counter[tuple[str, str, bool]]]:
    of_game = team_held(conn)
    out: dict[Slice, Counter[tuple[str, str, bool]]] = defaultdict(Counter)
    for game, team, window, m, _ in fight_reads.kept_maps(conn, rows.counted(conn)):
        if held := of_game.get((game, team)):
            for owner, at in product(rows.owners(team, window), (m, "")):
                out[owner, window, at].update(held)
    return out


def _of(c: Counter[tuple[str, str, bool]], buy: str, gun: str | None = None) -> tuple[int, int]:
    found = [(k, n) for k, n in c.items() if k[0] == buy and (gun is None or k[1] == gun)]
    return sum(n for k, n in found if k[2]), sum(n for _, n in found)


def gun_wins(conn: Connection, team: str, window: str, map_name: str | None) -> list[GunWin]:
    key, held_by = (team, window, map_name or ""), held_guns(conn)
    mine, rest = held_by.get(key, Counter()), rows.league(held_by, *key)
    out = []
    for buy in ("full", "half", "pistol"):
        _, n = _of(mine, buy)
        _, league_n = _of(rest, buy)
        guns: Counter[str] = Counter()
        for (b, gun, _), v in mine.items():
            if b == buy:
                guns[gun] += v
        for gun, _ in sorted(guns.items(), key=lambda kv: (-kv[1], kv[0])):
            won, held = _of(mine, buy, gun)
            league_won, league_held_n = _of(rest, buy, gun)
            out.append(
                GunWin(
                    weapon=gun,
                    buy=BuyKind(buy),
                    held=Share(count=held, total=n),
                    won=Share(count=won, total=held),
                    league_held=Share(count=league_held_n, total=league_n),
                    league_won=Share(count=league_won, total=league_held_n),
                )
            )
    return out
