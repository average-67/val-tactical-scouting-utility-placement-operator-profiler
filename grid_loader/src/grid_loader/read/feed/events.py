import json
import re
from compression import zstd
from dataclasses import dataclass, field
from datetime import datetime
from typing import TYPE_CHECKING, Any, NamedTuple

from grid_loader.read.feed.buy_phase import Placed, Purse, undone_buys
from grid_loader.read.feed.damage import DamageMeter
from grid_loader.read.feed.movement import Track
from grid_loader.read.models import Loadout, VetoStep

if TYPE_CHECKING:
    from collections.abc import Callable, Iterable, Iterator
    from pathlib import Path

    from grid_loader.read.feed.damage import Hit
    from grid_loader.read.feed.map_view import Point
    from grid_loader.read.models import Json

SAMPLE_EVERY = 0.4
TIME = '"occurredAt":"'
SPIKE = "spike"
EXPLOSION = "bombExploded"
VETOES = {
    "team-banned-map": "ban",
    "team-picked-map": "pick",
    "series-picked-map": "decider",
}
SPIKE_STEPS = {
    "player-completed-plantBomb": "planted",
    "team-completed-plantBomb": "planted",
    "player-completed-beginDefuseBomb": "defuse started",
    "player-completed-stopDefuseBomb": "defuse stopped",
    "player-completed-reachDefuseBombCheckpoint": "defuse checkpoint",
    "player-completed-defuseBomb": "defused",
}
SPIKE_ITEMS = {"player-pickedUp-item": "picked up", "player-dropped-item": "dropped"}
SELF, TEAMMATE, REVIVED = "self", "teammate", "revived"
FALLS = {
    "player-selfkilled-player": SELF,
    "player-teamkilled-player": TEAMMATE,
    "player-revived-player": REVIVED,
    "player-selfrevived-player": REVIVED,
}
SAMPLED = re.compile(
    r'"alive":|"(?:game-!?started-round|round-ended-freezetime|team-won-round|'
    r'series-!started-game)"'
)
TAKEN_BACK = re.compile(r'"type":"[a-z]+-!')


class Kill(NamedTuple):
    event: str
    at: float
    killer: str
    killer_team: str
    victim: str
    victim_team: str
    killer_at: Point | None
    victim_at: Point | None
    weapon: str | None
    helpers: list[str]


class Shot(NamedTuple):
    event: str
    at: float
    attacker: str
    attacker_team: str
    victim: str
    victim_team: str
    hit: Hit
    attacker_at: Point | None
    victim_at: Point | None


class Act(NamedTuple):
    event: str
    at: float
    player: str | None
    team: str
    place: Point | None
    action: str = ""


class Fall(NamedTuple):
    event: str
    at: float
    player: str
    by: str | None
    kind: str


class Timeout(NamedTuple):
    event: str
    at: float


class Start(NamedTuple):
    items: list[str]
    credits: int | None


class Win(NamedTuple):
    event: str
    team: str
    win_type: str


@dataclass(slots=True)
class RoundFeed:
    game: str
    number: int
    started_at: float
    event: str
    live_at: float | None = None
    win: Win | None = None
    won_at: float | None = None
    ended_at: float | None = None
    last_seen: float = 0.0
    sides: dict[str, str] = field(default_factory=dict)
    starts: dict[str, Start] = field(default_factory=dict)
    loadouts: dict[str, Loadout] = field(default_factory=dict)
    tracks: dict[str, Track] = field(default_factory=dict)
    meter: DamageMeter = field(default_factory=DamageMeter)
    kills: list[Kill] = field(default_factory=list)
    shots: list[Shot] = field(default_factory=list)
    spike: list[Act] = field(default_factory=list)
    orbs: list[Act] = field(default_factory=list)
    falls: list[Fall] = field(default_factory=list)
    timeouts: list[Timeout] = field(default_factory=list)
    placed: dict[str, list[Placed]] = field(default_factory=dict)
    returned: set[str] = field(default_factory=set)

    def leave_out(self, taken_back: set[str]) -> None:
        if self.win and self.win.event in taken_back:
            self.win = None
        lists: list[list[Any]] = [self.kills, self.shots, self.spike, self.orbs, self.falls]
        for rows in [*lists, self.timeouts]:
            rows[:] = [row for row in rows if row.event not in taken_back]


class Void(NamedTuple):
    game: str
    start: float
    end: float


class Feed:
    def __init__(self, ultimates: frozenset[str]) -> None:
        self.ultimates = ultimates
        self.rounds: dict[tuple[str, int], RoundFeed] = {}
        self.current: RoundFeed | None = None
        self.game_of: dict[str, str] = {}
        self.points: dict[str, int] = {}
        self.vetoes: list[tuple[str, VetoStep]] = []
        self.taken_back: set[str] = set()
        self.voids: list[Void] = []
        self.timeout_at: float | None = None
        self.last_state: Json = {}
        self.handlers: dict[str, Callable[[Json, float], None]] = {
            "series-started-game": self._game_start,
            "game-started-round": self._round_start,
            "round-ended-freezetime": self._live,
            "team-won-round": self._won,
            "game-ended-round": self._round_end,
            "freezetime-started-timeout": self._timeout_start,
            "freezetime-ended-timeout": self._timeout_end,
            "player-used-ability": self._place,
            "player-killed-player": self._kill,
            "player-damaged-player": self._damage,
            "player-completed-captureUltimateOrb": self._orb,
            "game-!started-round": self._no_round,
            "series-!started-game": self._no_game,
            **dict.fromkeys(VETOES, self._veto),
            **dict.fromkeys(SPIKE_STEPS, self._spike),
            **dict.fromkeys(SPIKE_ITEMS, self._spike_item),
            **dict.fromkeys(FALLS, self._fall),
        }

    @property
    def veto_steps(self) -> list[VetoStep]:
        left = [step for event, step in self.vetoes if event not in self.taken_back]
        return [step._replace(number=number) for number, step in enumerate(left, 1)]

    def rounds_of(self, game: str) -> list[RoundFeed]:
        found = (r for r in self.rounds.values() if r.game == game)
        return sorted(found, key=lambda r: r.started_at)

    def apply(self, event: Json, at: float) -> None:
        if undone := event.get("revertedEventId"):
            self.taken_back.add(undone)
            if self.current:
                self.current.meter.take_back(undone)
        if handler := self.handlers.get(event["type"]):
            handler(event, at)

    def track(self, event: Json, at: float) -> None:
        now = self.current
        if now is None or (now.won_at is not None and at > now.won_at):
            return
        game = _game(event, now.game)
        for player in _players(game):
            track = now.tracks.setdefault(player["id"], Track())
            if "alive" in player:
                track.alive(at, is_alive=bool(player["alive"]))
            if place := _point(player):
                track.place(at, place)

    def seen(self, at: float) -> None:
        if self.current:
            self.current.last_seen = at

    def _game_start(self, event: Json, _: float) -> None:
        self.game_of[event["id"]] = event["target"]["id"]

    def _round_start(self, event: Json, at: float) -> None:
        before, game = self.current, event["actor"]["id"]
        if before:
            before.last_seen = at
        number = event["actor"]["stateDelta"]["segments"][0]["sequenceNumber"]
        self.current = RoundFeed(game, number, at, event["id"], last_seen=at)
        self.rounds[game, number] = self.current
        earlier = self.rounds.get((game, number - 1))
        for team in _game(event, game).get("teams") or []:
            is_same_side = before is not None and before.sides.get(team["id"]) == team.get("side")
            for player in team.get("players") or []:
                pid = player["id"]
                self.current.starts[pid] = Start(_items(player), player.get("money"))
                held = earlier.loadouts.get(pid) if earlier and is_same_side else None
                if held and self._has_fewer_points(player):
                    held.has_used_ultimate = True
                    held.unused = {k: v for k, v in held.unused.items() if k not in self.ultimates}

    def _live(self, event: Json, at: float) -> None:
        now = self.current
        if now is None:
            return
        now.live_at = at
        for team in _game(event, now.game).get("teams") or []:
            now.sides[team["id"]] = team.get("side", "")
            for player in team.get("players") or []:
                start = now.starts.get(player["id"], Start([], None))
                now.loadouts[player["id"]] = Loadout(
                    items=_items(player),
                    items_before=start.items,
                    credits_before=start.credits,
                    credits_after=player.get("money", 0),
                    worth=player.get("loadoutValue", 0),
                )
                self.points[player["id"]] = player.get("ultimatePoints") or 0
                placed = now.placed.pop(player["id"], [])
                now.returned |= undone_buys(placed, _purse(player))

    def _place(self, event: Json, _: float) -> None:
        now = self.current
        if now is None or now.live_at is not None:
            return
        actor, ability = event["actor"], event["target"]["id"]
        state = actor["state"].get("game") or {}
        change = (actor.get("stateDelta") or {}).get("game") or {}
        left = {a["id"]: a.get("charges") or 0 for a in state.get("abilities") or []}
        price = -(change.get("loadoutValue") or 0)
        now.placed.setdefault(actor["id"], []).append(
            Placed(event["id"], ability, price, left.get(ability, 0), _purse(state))
        )

    def _won(self, event: Json, at: float) -> None:
        number = event["target"]["state"]["sequenceNumber"]
        found = self.rounds.get((self.current.game, number)) if self.current else None
        if found:
            state = event["actor"]["state"].get("round") or {}
            found.win = Win(event["id"], event["actor"]["id"], state.get("winType", ""))
            found.won_at = at

    def _round_end(self, event: Json, at: float) -> None:
        now = self.current
        if now is None:
            return
        now.ended_at = at
        for player in _players(_game(event, now.game)):
            if held := now.loadouts.get(player["id"]):
                left = player.get("abilities") or []
                held.unused = {a["id"]: a["charges"] for a in left if a.get("charges")}
                held.has_used_ultimate = self._has_fewer_points(player)
                self.points[player["id"]] = player.get("ultimatePoints") or 0

    def _has_fewer_points(self, player: Json) -> bool:
        return (player.get("ultimatePoints") or 0) < self.points.get(player["id"], 0)

    def _timeout_start(self, _: Json, at: float) -> None:
        self.timeout_at = at

    def _timeout_end(self, event: Json, _: float) -> None:
        if self.current and self.timeout_at is not None:
            self.current.timeouts.append(Timeout(event["id"], self.timeout_at))
        self.timeout_at = None

    def _kill(self, event: Json, at: float) -> None:
        if self.current is None:
            return
        actor, target = event["actor"], event["target"]
        change = actor.get("stateDelta") or {}
        helpers = (change.get("game") or {}).get("killAssistsReceivedFromPlayer") or []
        self.current.kills.append(
            Kill(
                event["id"],
                at,
                actor["id"],
                actor["state"].get("teamId"),
                target["id"],
                target["state"].get("teamId"),
                _place(actor),
                _place(target),
                next(iter((change.get("round") or {}).get("weaponKills") or {}), None),
                [h["playerId"] for h in helpers],
            )
        )

    def _damage(self, event: Json, at: float) -> None:
        if self.current is None or "actor" not in event:
            return
        actor, target = event["actor"], event["target"]
        in_round = actor["state"].get("round") or {}
        self.current.shots += [
            Shot(
                event["id"],
                at,
                actor["id"],
                actor["state"].get("teamId"),
                target["id"],
                target["state"].get("teamId"),
                hit,
                _place(actor),
                _place(target),
            )
            for hit in self.current.meter.read(event["id"], actor["id"], in_round)
        ]

    def _orb(self, event: Json, at: float) -> None:
        if self.current:
            self.current.orbs.append(_act(event, at, "taken"))

    def _spike(self, event: Json, at: float) -> None:
        if self.current:
            self.current.spike.append(_act(event, at, SPIKE_STEPS[event["type"]]))

    def _spike_item(self, event: Json, at: float) -> None:
        if self.current and event["target"]["id"] == SPIKE:
            self.current.spike.append(_act(event, at, SPIKE_ITEMS[event["type"]]))

    def _fall(self, event: Json, at: float) -> None:
        if self.current:
            player, by = event["target"]["id"], event["actor"]["id"]
            fall = Fall(event["id"], at, player, by if by != player else None, FALLS[event["type"]])
            self.current.falls.append(fall)

    def _veto(self, event: Json, _: float) -> None:
        actor = event["actor"]
        team = actor["id"] if actor["type"] == "team" else None
        step = VetoStep(len(self.vetoes) + 1, VETOES[event["type"]], team, event["target"]["id"])
        self.vetoes.append((event["id"], step))

    def _no_round(self, event: Json, at: float) -> None:
        undone = event.get("revertedEventId")
        self._void([r for r in self.rounds.values() if r.event == undone], at)

    def _no_game(self, event: Json, at: float) -> None:
        game = self.game_of.get(event.get("revertedEventId") or "") or event["target"]["id"]
        self._void(self.rounds_of(game), at)

    def _void(self, gone: Iterable[RoundFeed], at: float) -> None:
        for found in gone:
            self.voids.append(Void(found.game, found.started_at, at))
            del self.rounds[found.game, found.number]
            if self.current is found:
                self.current = None


def read(path: Path, ultimates: frozenset[str]) -> Feed:
    feed = Feed(ultimates)
    needed = re.compile('"(?:' + "|".join(map(re.escape, feed.handlers)) + ')"')
    last, last_line = 0.0, ""
    for line in _lines(path):
        if '"seriesState":{' in line:
            last_line = line
        at = _time(line)
        is_sample = at - last >= SAMPLE_EVERY or bool(SAMPLED.search(line))
        if not is_sample and not needed.search(line) and not TAKEN_BACK.search(line):
            continue
        for event in json.loads(line)["events"]:
            feed.apply(event, at)
            if is_sample:
                feed.track(event, at)
        if is_sample:
            last = at
            feed.seen(at)
    states = (e["seriesState"] for e in json.loads(last_line)["events"] if e.get("seriesState"))
    feed.last_state = next(states)
    for found in feed.rounds.values():
        found.leave_out(feed.taken_back)
    return feed


def _lines(path: Path) -> Iterator[str]:
    with zstd.open(path, "rt", encoding="utf-8") as lines:
        yield from lines


def _time(line: str) -> float:
    start = line.index(TIME) + len(TIME)
    return datetime.fromisoformat(line[start : line.index('"', start)]).timestamp()


def _game(event: Json, game: str) -> Json:
    games = (event.get("seriesState") or {}).get("games") or []
    return next((g for g in games if g["id"] == game), {})


def _players(game: Json) -> Iterator[Json]:
    for team in game.get("teams") or []:
        yield from team.get("players") or []


def _items(player: Json) -> list[str]:
    return [item["id"] for item in (player.get("inventory") or {}).get("items") or []]


def _point(state: Json) -> Point | None:
    at = state.get("position")
    return (at["x"], at["y"]) if at else None


def _purse(player: Json) -> Purse:
    return Purse(player.get("money") or 0, player.get("loadoutValue") or 0)


def _place(actor: Json) -> Point | None:
    return _point((actor.get("state") or {}).get("game") or {})


def _act(event: Json, at: float, action: str) -> Act:
    actor = event["actor"]
    if actor["type"] == "team":
        return Act(event["id"], at, None, actor["id"], None, action)
    return Act(event["id"], at, actor["id"], actor["state"].get("teamId"), _place(actor), action)
