# Players' fights on the kept maps: kills, deaths, damage assists, damage, head hits, first kills
# and deaths, KAST, survival and clutches, folded per team, window and map. A record, not a
# forecast: every figure is counted from the rounds, none is tested against later maps.

from collections import Counter, defaultdict
from functools import cache
from typing import TYPE_CHECKING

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

RIFLES = ("vandal", "phantom")
SNIPERS = ("operator", "outlaw", "marshal")
MULTI_MIN = 2  # kills in a round that make a multikill
PISTOLS = (
    "sheriff",
    "ghost",
    "bandit",
    "frenzy",
    "shorty",
    "classic",
)  # best first: the one counted


class Tally:
    """Sums of one player's fights over some rounds."""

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
    """One player's map: his agent, fights in total and per side, and gun picks."""

    def __init__(self) -> None:
        self.agents: Counter[str] = Counter()
        self.total = Tally()
        self.sides: dict[str, Tally] = defaultdict(Tally)
        self.guns: Counter[tuple[str, str]] = Counter()
        self.held: Counter[tuple[str, str, bool]] = Counter()  # (buy, gun, won) -> rounds

    def add(self, played: tuple, line: Counter[str]) -> None:
        _, _, side, agent, items, won, buy = played
        tally = Tally()
        tally.c = line
        self.total.add(tally)
        self.sides[side].add(tally)
        if agent:
            self.agents[agent] += 1
        self.guns.update(_guns(items, buy))
        if gun := _held(items, buy):
            self.held[buy, gun, bool(won)] += 1

    @property
    def agent(self) -> str | None:
        return min(self.agents.items(), key=lambda kv: (-kv[1], kv[0]))[0] if self.agents else None


class Round:
    """One round: who played it, its kills in time order and the damage between players."""

    def __init__(self, players: list, found: list, damage: dict) -> None:
        self.players = players  # (team, player, side, agent, items, won, buy)
        self.kills = found  # (t, killer, killer_team, victim, victim_team, weapon)
        self.damage = damage  # (attacker, victim) -> (amount, head, hits)
        self.out: dict[str, Counter[str]] = {p[1]: Counter(rounds=1) for p in players}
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

    # the round's first kill after the buy phase
    def _first(self) -> None:
        timed = [k for k in self.kills if k[0] is None or k[0] >= 0]
        if timed:
            _, killer, killer_team, victim, victim_team, _ = timed[0]
            if killer_team != victim_team:
                self._add(killer, "first_kills")
            self._add(victim, "first_deaths")

    def _kills(self) -> None:
        alive: dict[str, set[str]] = defaultdict(set)
        for team, player, *_ in self.players:
            alive[team].add(player)
        clutch: dict[str, tuple[str, int]] = {}
        made: Counter[str] = Counter()
        for i, (t, killer, killer_team, victim, victim_team, weapon) in enumerate(self.kills):
            if killer_team != victim_team:
                made[killer] += 1
                self._add(killer, "kills")
                self._add(killer, f"weapon:{weapon or 'ability'}")
            self._add(victim, "deaths")
            if victim not in self.killed:
                self._add(victim, "deaths_rounds")
            trader = self._trader(i, t, killer, victim_team)
            if trader:
                self._add(victim, "traded")
                self._add(victim, f"traded_by:{trader}")
            self.killed.add(victim)
            alive[victim_team].discard(victim)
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
        won = {p[0]: p[5] for p in self.players}
        for team, (player, against) in clutch.items():
            win = int(bool(won.get(team)))
            self._add(player, "clutches")
            self._add(player, "clutches_won", win)
            self._add(player, f"clutch:{against}")
            self._add(player, f"clutch_won:{against}", win)

    # damage, head hits and damage assists: a hit on a player a teammate then killed
    def _damage(self) -> None:
        team_of = {p[1]: p[0] for p in self.players}
        killers = {v: (k, kt) for _, k, kt, v, vt, _ in self.kills if kt != vt}
        for (attacker, victim), (amount, head, hits) in self.damage.items():
            self._add(attacker, "damage", amount)
            self._add(attacker, "head", head)
            self._add(attacker, "hits", hits)
            killer, killer_team = killers.get(victim, (None, None))
            if killer and attacker != killer and team_of.get(attacker) == killer_team:
                self._add(attacker, "assists")

    # who traded the victim's death: the teammate who killed his killer within the trade window
    def _trader(self, i: int, t: float | None, killer: str, team: str) -> str | None:
        if t is None:
            return None
        return next(
            (
                k
                for t2, k, kt, v, _, _ in self.kills[i + 1 :]
                if v == killer and kt == team and t2 is not None and t2 - t <= TRADE_WINDOW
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


# (game, team, player) -> his map; and (game, team) -> rounds won and lost
def _games(conn: Connection) -> tuple[dict[tuple[str, str, str], PlayerGame], dict]:
    k = rows.kept(conn)
    players = defaultdict(list)
    for game, rnd, team, player, side, agent, items, won, buy in fight_reads.player_rounds(conn, k):
        players[game, rnd].append((team, player, side, agent, items, won, buy))
    found = defaultdict(list)
    for game, rnd, t, killer, kt, victim, vt, weapon in fight_reads.round_kills(conn, k):
        found[game, rnd].append((t, killer, kt, victim, vt, weapon))
    damage: dict[tuple[str, int], dict] = defaultdict(dict)
    for game, rnd, attacker, victim, amount, head, hits in fight_reads.round_damage(conn, k):
        damage[game, rnd][attacker, victim] = (int(amount or 0), int(head or 0), int(hits or 0))
    objectives = _objectives(conn, k)
    out: dict[tuple[str, str, str], PlayerGame] = defaultdict(PlayerGame)
    score: dict[tuple[str, str], Counter[bool]] = defaultdict(Counter)
    for (game, rnd), played in players.items():
        lines = Round(played, found.get((game, rnd), []), damage.get((game, rnd), {})).lines()
        for player, kind in objectives.get((game, rnd), []):
            if player in lines:
                lines[player][kind] += 1
        for p in played:
            out[game, p[0], p[1]].add(p, lines[p[1]])
        for team in {p[0] for p in played}:
            score[game, team][bool(next(p[5] for p in played if p[0] == team))] += 1
    return out, score


class Line:
    """One player's fights in one slice: in total, per side, agent and map, guns and maps."""

    def __init__(self) -> None:
        self.total = Tally()
        self.sides: dict[str, Tally] = defaultdict(Tally)
        self.agents: dict[str, Tally] = defaultdict(Tally)
        self.agent_maps: dict[str, Counter[bool]] = defaultdict(Counter)
        self.maps: dict[str, Tally] = defaultdict(Tally)
        self.map_won: dict[str, Counter[bool]] = defaultdict(Counter)
        self.map_agents: dict[str, Counter[str]] = defaultdict(Counter)
        self.guns: Counter[tuple[str, str]] = Counter()
        self.games: list[tuple[str, str, bool]] = []  # game, map, won
        self.held: Counter[tuple[str, str, bool]] = Counter()

    def add(self, game: str, m: str, pg: PlayerGame, *, won: bool) -> None:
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
        self.games.append((game, m, won))


type Slice = tuple[str, str, str]  # team, window, map ("" for all maps)


@per_run
@cache
def lines(conn: Connection) -> tuple[dict[Slice, dict[str, Line]], dict, dict]:
    played, score = _games(conn)
    kept = fight_reads.kept_maps(conn, rows.kept(conn))
    by_team: dict[tuple[str, str], list[str]] = defaultdict(list)
    for game, team, player in played:
        by_team[game, team].append(player)
    out: dict[Slice, dict[str, Line]] = defaultdict(lambda: defaultdict(Line))
    for game, team, window, m, won in kept:
        for player in by_team.get((game, team), []):
            for at in ("", m):
                out[team, window, at][player].add(
                    game, m, played[game, team, player], won=bool(won)
                )
    return out, played, score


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
    """The fight fields of one player in one slice, for `/players`."""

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


# his kills by weapon, and the teammates who traded his deaths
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
    line = lines(conn)[0].get((team, window, map_name or ""), {}).get(player)
    if line is None or not line.total.c["rounds"]:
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
    for (game, team, player), pg in lines(conn)[1].items():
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
        first = (t is None or t >= 0) and (game, rnd) not in seen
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


# (window, map) -> (buy, gun, won) -> player-rounds, over every team: the league for `gun_wins`
@per_run
@cache
def league_held(conn: Connection) -> dict[tuple[str, str], Counter[tuple[str, str, bool]]]:
    out: dict[tuple[str, str], Counter[tuple[str, str, bool]]] = defaultdict(Counter)
    for (_, window, at), found in lines(conn)[0].items():
        for line in found.values():
            out[window, at].update(line.held)
    return out


def _of(c: Counter[tuple[str, str, bool]], buy: str, gun: str | None = None) -> tuple[int, int]:
    found = [(k, n) for k, n in c.items() if k[0] == buy and (gun is None or k[1] == gun)]
    return sum(n for k, n in found if k[2]), sum(n for _, n in found)


def gun_wins(conn: Connection, team: str, window: str, map_name: str | None) -> list[GunWin]:
    at = map_name or ""
    mine: Counter[tuple[str, str, bool]] = Counter()
    for line in lines(conn)[0].get((team, window, at), {}).values():
        mine.update(line.held)
    rest = league_held(conn)[window, at] - mine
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
