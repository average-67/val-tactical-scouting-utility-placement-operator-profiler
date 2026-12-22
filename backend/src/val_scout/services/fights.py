from collections import Counter, defaultdict
from functools import cache
from itertools import product
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core import callouts
from val_scout.core.evidence import Share
from val_scout.core.rules import TRADE_WINDOW
from val_scout.core.weapons import PRIMARY_TIERS, tier_weapons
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

if TYPE_CHECKING:
    from sqlalchemy import Connection, Table


class Played(NamedTuple):
    team: str
    player: str
    side: str
    agent: str | None
    items: str | None
    won: bool
    buy: str | None


class Kill(NamedTuple):
    t: float | None
    killer: str
    killer_team: str
    victim: str
    victim_team: str
    weapon: str | None


RIFLES = ("vandal", "phantom")
SNIPERS = ("operator", "outlaw", "marshal")
MULTI_MIN = 2
PISTOLS = (
    "sheriff",
    "ghost",
    "bandit",
    "frenzy",
    "shorty",
    "classic",
)  # best first: the one counted


class Tally:
    def __init__(self) -> None:
        self.c: Counter[str] = Counter()

    def add(self, other: Tally) -> None:
        self.c.update(other.c)

    def out(self) -> Fights:
        c, n = self.c, self.c["rounds"]
        return Fights(
            rounds=n,
            kills=c["kills"],
            deaths=c["deaths"],
            assists=c["assists"],
            damage=c["damage"],
            head=Share(count=c["head"], total=c["hits"]),
            first_kills=Share(count=c["first_kills"], total=n),
            first_deaths=Share(count=c["first_deaths"], total=n),
            kast=Share(count=c["kast"], total=n),
            survived=Share(count=n - c["deaths_rounds"], total=n),
            clutches=Share(count=c["clutches_won"], total=c["clutches"]),
        )


class PlayerGame:
    def __init__(self) -> None:
        self.agents: Counter[str] = Counter()
        self.total = Tally()
        self.sides: dict[str, Tally] = defaultdict(Tally)
        self.guns: Counter[tuple[str, str]] = Counter()
        self.held: Counter[tuple[str, str, bool]] = Counter()  # (buy, gun, won) -> rounds

    def add(self, played: Played, line: Counter[str]) -> None:
        tally = Tally()
        tally.c = line
        self.total.add(tally)
        self.sides[played.side].add(tally)
        if played.agent:
            self.agents[played.agent] += 1
        self.guns.update(_guns(played.items, played.buy))
        if played.buy is not None and (gun := _held(played.items, played.buy)):
            self.held[played.buy, gun, bool(played.won)] += 1

    @property
    def agent(self) -> str | None:
        return min(self.agents.items(), key=lambda kv: (-kv[1], kv[0]))[0] if self.agents else None


# the first such kill of a round is its opening, as in `dao.build_reads.joins.first_kills`
def opens(t: float | None, killer_team: str, victim_team: str) -> bool:
    return t is not None and t >= 0 and killer_team != victim_team


class Round:
    def __init__(self, players: list[Played], found: list[Kill], damage: dict) -> None:
        self.players = players
        self.kills = found
        self.damage = damage  # (attacker, victim) -> (amount, head, hits)
        self.out: dict[str, Counter[str]] = {p.player: Counter(rounds=1) for p in players}
        self.killed: set[str] = set()

    def lines(self) -> dict[str, Counter[str]]:
        self._first()
        self._kills()
        self._damage()
        for player, line in self.out.items():
            if line["kills"] or line["assists"] or player not in self.killed or line["traded"]:
                line["kast"] += 1
        return self.out

    def _add(self, player: str, key: str, n: int = 1) -> None:
        if player in self.out:
            self.out[player][key] += n

    def _first(self) -> None:
        first = next(
            (kill for kill in self.kills if opens(kill.t, kill.killer_team, kill.victim_team)), None
        )
        if first:
            self._add(first.killer, "first_kills")
            self._add(first.victim, "first_deaths")

    def _kills(self) -> None:
        alive: dict[str, set[str]] = defaultdict(set)
        for played in self.players:
            alive[played.team].add(played.player)
        clutch: dict[str, tuple[str, int]] = {}
        made: Counter[str] = Counter()
        for kill in self.kills:
            if kill.killer_team != kill.victim_team:
                made[kill.killer] += 1
                self._add(kill.killer, "kills")
                self._add(kill.killer, f"weapon:{kill.weapon or 'ability'}")
            self._add(kill.victim, "deaths")
            if kill.victim not in self.killed:
                self._add(kill.victim, "deaths_rounds")
            trader = self._trader(kill)
            if trader:
                self._add(kill.victim, "traded")
                self._add(kill.victim, f"traded_by:{trader}")
            self.killed.add(kill.victim)
            alive[kill.victim_team].discard(kill.victim)
            for team, left in alive.items():
                others = sum(len(v) for x, v in alive.items() if x != team)
                if len(left) == 1 and others and team not in clutch:
                    clutch[team] = (next(iter(left)), min(others, 5))
        self._multi(made)
        self._clutches(clutch)

    def _multi(self, made: Counter[str]) -> None:
        for player, n in made.items():
            if n >= MULTI_MIN:
                self._add(player, f"multi:{min(n, 5)}")

    def _clutches(self, clutch: dict[str, tuple[str, int]]) -> None:
        won = {played.team: played.won for played in self.players}
        for team, (player, against) in clutch.items():
            win = int(bool(won.get(team)))
            self._add(player, "clutches")
            self._add(player, "clutches_won", win)
            self._add(player, f"clutch:{against}")
            self._add(player, f"clutch_won:{against}", win)

    # a damage assist is a hit on a player a teammate then killed
    def _damage(self) -> None:
        team_of = {played.player: played.team for played in self.players}
        killers = {
            kill.victim: (kill.killer, kill.killer_team)
            for kill in self.kills
            if kill.killer_team != kill.victim_team
        }
        for (attacker, victim), (amount, head, hits) in self.damage.items():
            self._add(attacker, "damage", amount)
            self._add(attacker, "head", head)
            self._add(attacker, "hits", hits)
            killer, killer_team = killers.get(victim, (None, None))
            if killer and attacker != killer and team_of.get(attacker) == killer_team:
                self._add(attacker, "assists")

    # as in `dao.build_reads.rounds._trade`: a kill at the same time trades, whatever its order
    def _trader(self, kill: Kill) -> str | None:
        if kill.t is None:
            return None
        return next(
            (
                later.killer
                for later in self.kills
                if later.victim == kill.killer
                and later.killer_team == kill.victim_team
                and later.t is not None
                and 0 <= later.t - kill.t <= TRADE_WINDOW
            ),
            None,
        )


# the gun a player-round counts in the gun record: the best primary on a full buy, the best
# sidearm on a pistol round, nothing on other buys
def _held(items: str | None, buy: str | None) -> str | None:
    held = set((items or "").split(","))
    if buy == "full":
        found = [w for tier in PRIMARY_TIERS for w in tier_weapons(tier) if w in held]
        return found[0] if found else None
    if buy == "pistol":
        return next((w for w in PISTOLS if w in held), None)
    return None


def _guns(items: str | None, buy: str | None) -> list[tuple[str, str]]:
    held = set((items or "").split(","))
    out = [("rifle", w) for w in RIFLES if w in held][:1]
    out += [("sniper", w) for w in SNIPERS if w in held][:1]
    if buy == "pistol":
        out += [("pistol", w) for w in PISTOLS if w in held][:1]
    return out


# (game, round) -> (player, "plants" or "defuses") of the kept games
def _objectives(conn: Connection, k: Table) -> dict[tuple[str, int], list[tuple[str, str]]]:
    out: dict[tuple[str, int], list[tuple[str, str]]] = defaultdict(list)
    for game, rnd, player, kind in fight_reads.round_objectives(conn, k):
        out[game, rnd].append((player, kind))
    return out


# (game, team, player) -> his map
@per_run
@cache
def player_games(conn: Connection) -> dict[tuple[str, str, str], PlayerGame]:
    k = rows.kept(conn)
    players: defaultdict[tuple[str, int], list[Played]] = defaultdict(list)
    for game, rnd, team, player, side, agent, items, won, buy in fight_reads.player_rounds(conn, k):
        players[game, rnd].append(Played(team, player, side, agent, items, won, buy))
    found: defaultdict[tuple[str, int], list[Kill]] = defaultdict(list)
    for game, rnd, t, killer, kt, victim, vt, weapon in fight_reads.round_kills(conn, k):
        found[game, rnd].append(Kill(t, killer, kt, victim, vt, weapon))
    damage: dict[tuple[str, int], dict] = defaultdict(dict)
    for game, rnd, attacker, victim, amount, head, hits in fight_reads.round_damage(conn, k):
        damage[game, rnd][attacker, victim] = (int(amount or 0), int(head or 0), int(hits or 0))
    objectives = _objectives(conn, k)
    out: dict[tuple[str, str, str], PlayerGame] = defaultdict(PlayerGame)
    for (game, rnd), played in players.items():
        lines = Round(played, found.get((game, rnd), []), damage.get((game, rnd), {})).lines()
        for player, kind in objectives.get((game, rnd), []):
            if player in lines:
                lines[player][kind] += 1
        for player_round in played:
            out[game, player_round.team, player_round.player].add(
                player_round, lines[player_round.player]
            )
    return out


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


def _kills_out(conn: Connection, c: Counter[str]) -> tuple[list[WeaponKills], list[Trade]]:
    names = rows.handles(conn)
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
    out.weapon_kills, out.trades = _kills_out(conn, line.total.c)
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


# (team, game) -> the team's duels on the map: kills, first kills and Operator kills each way
@per_run
@cache
def map_duels(conn: Connection) -> dict[tuple[str, str], list[MapDuel]]:
    names = rows.handles(conn)
    tally: dict[tuple[str, str], Counter[tuple[str, str, str]]] = defaultdict(Counter)
    seen: set[tuple[str, int]] = set()
    for game, rnd, t, killer, kt, victim, vt, weapon in fight_reads.round_kills(
        conn, rows.kept(conn)
    ):
        if kt == vt or killer not in names or victim not in names:
            continue
        first = opens(t, kt, vt) and (game, rnd) not in seen
        if first:
            seen.add((game, rnd))
        for team, mine, theirs, way in (
            (kt, killer, victim, "kills"),
            (vt, victim, killer, "deaths"),
        ):
            c = tally[team, game]
            c[mine, theirs, way] += 1
            if first:
                c[mine, theirs, f"first_{way}"] += 1
            if weapon == "operator":
                c[mine, theirs, f"operator_{way}"] += 1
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
    for buy in ("full", "pistol"):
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
