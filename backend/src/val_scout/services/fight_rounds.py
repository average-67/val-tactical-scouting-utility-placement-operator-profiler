from collections import Counter, defaultdict
from functools import cache
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.evidence import Share
from val_scout.core.rules import TRADE_WINDOW
from val_scout.core.weapons import PRIMARY_TIERS, tier_weapons
from val_scout.dao.build_reads import fights as fight_reads
from val_scout.dao.run_cache import per_run
from val_scout.schemas.players import Fights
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
PRIMARIES = tuple(w for tier in PRIMARY_TIERS for w in tier_weapons(tier))
COUNTED = {"full": PRIMARIES, "half": PRIMARIES + PISTOLS, "pistol": PISTOLS}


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


# a trade kill, `Round._trader` from the killer's side: his victim had just killed a teammate
def avenges(kill: Kill, kills: list[Kill]) -> bool:
    return kill.t is not None and any(
        before.killer == kill.victim
        and before.victim_team == kill.killer_team
        and before.victim != kill.killer
        and before.t is not None
        and 0 <= kill.t - before.t <= TRADE_WINDOW
        for before in kills
    )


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
# sidearm on a pistol round, on a half buy the best primary, else the best sidearm
def _held(items: str | None, buy: str | None) -> str | None:
    held = set((items or "").split(","))
    return next((w for w in COUNTED.get(buy or "", ()) if w in held), None)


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


# (game, round) -> its kills in the order they happened
def kills_by_round(conn: Connection, k: Table) -> dict[tuple[str, int], list[Kill]]:
    out: dict[tuple[str, int], list[Kill]] = defaultdict(list)
    for game, rnd, t, killer, kt, victim, vt, weapon in fight_reads.round_kills(conn, k):
        out[game, rnd].append(Kill(t, killer, kt, victim, vt, weapon))
    return out


# (game, team, player) -> his map
@per_run
@cache
def player_games(conn: Connection) -> dict[tuple[str, str, str], PlayerGame]:
    k = rows.kept(conn)
    players: defaultdict[tuple[str, int], list[Played]] = defaultdict(list)
    for game, rnd, team, player, side, agent, items, won, buy in fight_reads.player_rounds(conn, k):
        players[game, rnd].append(Played(team, player, side, agent, items, won, buy))
    found = kills_by_round(conn, k)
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
