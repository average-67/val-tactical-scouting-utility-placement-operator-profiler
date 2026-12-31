from collections import Counter, defaultdict
from typing import TYPE_CHECKING, NamedTuple, Protocol

from val_scout.core.numbers.evidence import Share
from val_scout.core.rules import TRADE_WINDOW
from val_scout.dao.reads.events import hits, kills, loadouts, spike_acts
from val_scout.dao.reads.games import games_by_id
from val_scout.dao.reads.rounds import round_facts
from val_scout.dao.store import kept
from val_scout.schemas.enums import BuyKind
from val_scout.schemas.players import Fights

if TYPE_CHECKING:
    from collections.abc import Iterable, Sequence

    from val_scout.dao.reads.events import Hit, Kill, Loadout
    from val_scout.dao.store import Store


class Played(NamedTuple):
    team: str
    buy: str | None
    held: Loadout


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
)
ACTIONS = {"planted": "plants", "defused": "defuses"}
MOST = 5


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
    def __init__(self, agent: str | None) -> None:
        self.agent = agent
        self.total = Tally()
        self.sides: dict[str, Tally] = defaultdict(Tally)
        self.guns: Counter[tuple[str, str]] = Counter()

    def add(self, played: Played, line: Counter[str]) -> None:
        tally = Tally()
        tally.c = line
        self.total.add(tally)
        self.sides[played.held.side].add(tally)
        self.guns.update(_guns(played))


def opens(kill: Kill) -> bool:
    return kill.t >= 0 and kill.killer_team != kill.victim_team


def _revenge(later: Kill, death: Kill) -> bool:
    return (
        later.victim == death.killer
        and later.killer_team == death.victim_team
        and 0 <= later.t - death.t <= TRADE_WINDOW
    )


def avenges(kill: Kill, found: Iterable[Kill]) -> bool:
    return any(before.victim != kill.killer and _revenge(kill, before) for before in found)


class Round:
    def __init__(
        self, played: Sequence[Played], killed: Sequence[Kill], dealt: Sequence[Hit]
    ) -> None:
        self.team_of = {p.held.player: p.team for p in played}
        self.won = {p.team: bool(p.held.won) for p in played}
        self.kills = killed
        self.dealt = dealt
        self.out: dict[int, Counter[str]] = {p: Counter(rounds=1) for p in self.team_of}
        self.killed: set[int] = set()

    def lines(self) -> dict[int, Counter[str]]:
        self._first()
        self._kills()
        self._damage()
        for player, line in self.out.items():
            if line["kills"] or line["assists"] or player not in self.killed or line["traded"]:
                line["kast"] += 1
        return self.out

    def _add(self, player: int, key: str, n: int = 1) -> None:
        if player in self.out:
            self.out[player][key] += n

    def _first(self) -> None:
        first = next(filter(opens, self.kills), None)
        if first:
            self._add(first.killer, "first_kills")
            self._add(first.victim, "first_deaths")

    def _kills(self) -> None:
        alive: dict[str, set[int]] = defaultdict(set)
        for player, team in self.team_of.items():
            alive[team].add(player)
        clutch: dict[str, tuple[int, int]] = {}
        made: Counter[int] = Counter()
        for kill in self.kills:
            if kill.killer_team != kill.victim_team:
                made[kill.killer] += 1
                self._add(kill.killer, "kills")
            self._add(kill.victim, "deaths")
            if kill.victim not in self.killed:
                self._add(kill.victim, "deaths_rounds")
            trader = self._trader(kill)
            if trader is not None:
                self._add(kill.victim, "traded")
                self._add(kill.victim, f"traded_by:{trader}")
            self.killed.add(kill.victim)
            alive[kill.victim_team].discard(kill.victim)
            for team, left in alive.items():
                others = sum(len(v) for x, v in alive.items() if x != team)
                if len(left) == 1 and others and team not in clutch:
                    clutch[team] = (next(iter(left)), min(others, MOST))
        self._multi(made)
        self._clutches(clutch)

    def _multi(self, made: Counter[int]) -> None:
        for player, n in made.items():
            if n >= MULTI_MIN:
                self._add(player, f"multi:{min(n, MOST)}")

    def _clutches(self, clutch: dict[str, tuple[int, int]]) -> None:
        for team, (player, against) in clutch.items():
            win = int(self.won[team])
            self._add(player, "clutches")
            self._add(player, "clutches_won", win)
            self._add(player, f"clutch:{against}")
            self._add(player, f"clutch_won:{against}", win)

    def _damage(self) -> None:
        killers = {
            kill.victim: (kill.killer, kill.killer_team)
            for kill in self.kills
            if kill.killer_team != kill.victim_team
        }
        for hit in self.dealt:
            self._add(hit.attacker, "damage", hit.amount)
            self._add(hit.attacker, "head", hit.head)
            self._add(hit.attacker, "hits", hit.hits)
            killer, team = killers.get(hit.victim, (hit.attacker, ""))
            if hit.attacker != killer and self.team_of.get(hit.attacker) == team:
                self._add(hit.attacker, "assists")

    def _trader(self, kill: Kill) -> int | None:
        return next((later.killer for later in self.kills if _revenge(later, kill)), None)


def _guns(played: Played) -> list[tuple[str, str]]:
    weapon, sidearm = played.held.weapon, played.held.sidearm
    out = [("rifle", weapon)] if weapon in RIFLES else []
    out += [("sniper", weapon)] if weapon in SNIPERS else []
    out += [("pistol", sidearm)] if played.buy == BuyKind.pistol and sidearm in PISTOLS else []
    return out


class InRound(Protocol):
    @property
    def round(self) -> int: ...


def by_round[R: InRound](found: Iterable[R]) -> dict[int, list[R]]:
    out: dict[int, list[R]] = defaultdict(list)
    for row in found:
        out[row.round].append(row)
    return out


@kept
def player_games(store: Store, game: int) -> dict[tuple[str, int], PlayerGame]:
    players: dict[int, list[Played]] = defaultdict(list)
    dealt: dict[int, list[Hit]] = defaultdict(list)
    for team in games_by_id(store)[game].teams:
        facts = round_facts(store).get((game, team), {})
        for held in loadouts(store).get((game, team), ()):
            players[held.round].append(Played(team, facts[held.round].buy, held))
        for hit in hits(store).get((game, team), ()):
            dealt[hit.round].append(hit)
    killed = by_round(kills(store).get(game, ()))
    acts = by_round(spike_acts(store).get(game, ()))
    out: dict[tuple[str, int], PlayerGame] = {}
    for number, played in players.items():
        lines = Round(played, killed.get(number, []), dealt.get(number, [])).lines()
        for act in acts.get(number, ()):
            if act.player in lines and act.action in ACTIONS:
                lines[act.player][ACTIONS[act.action]] += 1
        for p in played:
            key = (p.team, p.held.player)
            if key not in out:
                out[key] = PlayerGame(p.held.agent)
            out[key].add(p, lines[p.held.player])
    return out
