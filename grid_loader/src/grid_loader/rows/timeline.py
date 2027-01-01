import math
from bisect import bisect_right
from typing import TYPE_CHECKING, Any

from grid_loader.read.feed.events import EXPLOSION, REVIVED, TEAMMATE
from grid_loader.rows.tables import (
    CastRow,
    DamageRow,
    KillRow,
    MovementRow,
    OrbRow,
    OtherDeathRow,
    ReviveRow,
    SpikeRow,
)

if TYPE_CHECKING:
    from collections.abc import Iterable, Iterator

    from grid_loader.read.feed.casts import Cast
    from grid_loader.read.feed.events import Act, Feed, Kill, RoundFeed, Shot
    from grid_loader.read.feed.map_view import MapView, Point
    from grid_loader.read.models import Game
    from grid_loader.rows.numbers import Ids
    from grid_loader.rows.tables import Rows

JUST_BEFORE, JUST_AFTER = 0.5, 0.05
NO_SOURCE = frozenset({"", "unknown"})
BODY_PARTS = {"general": "other"}


class Timeline:
    def __init__(
        self, game: Game, feed: Feed, view: MapView, ids: Ids, setups: frozenset[str]
    ) -> None:
        self.setups = setups
        self.feed, self.view, self.ids = feed, view, ids
        self.grid_id, self.id = game.grid_id, ids.games[game.grid_id]
        self.players = {p.grid_id: ids.players[p.grid_id] for p in game.players}
        self.team_of = {p.grid_id: ids.teams[p.team] for p in game.players}
        self.rounds = [r for r in feed.rounds_of(game.grid_id) if r.sides]

    def rows(self, casts: list[Cast]) -> Rows:
        return {
            KillRow: self._numbered(KillRow, self._kills()),
            DamageRow: self._numbered(DamageRow, self._damage()),
            CastRow: self._numbered(CastRow, self._casts(casts)),
            SpikeRow: self._numbered(SpikeRow, self._spike()),
            OrbRow: self._numbered(OrbRow, self._orbs()),
            OtherDeathRow: self._numbered(OtherDeathRow, self._other_deaths()),
            ReviveRow: self._numbered(ReviveRow, self._revives()),
            MovementRow: list(self._movement()),
        }

    def _numbered(self, row: type[Any], found: Iterable[tuple]) -> list[Any]:
        ordered = sorted(found, key=lambda x: tuple(map(_empty_last, x)))
        return [row(self.id, number, *x) for number, x in enumerate(ordered, 1)]

    def _kills(self) -> Iterator[tuple]:
        for now in self.rounds:
            for kill in now.kills:
                if kill.killer not in self.players or kill.victim not in self.players:
                    continue
                cause, is_headshot = _cause(now, kill)
                yield (
                    now.number,
                    clock(kill.at, now),
                    self.players[kill.killer],
                    self.players[kill.victim],
                    self.ids.teams[kill.killer_team],
                    self.ids.teams[kill.victim_team],
                    sorted(self.players[h] for h in kill.helpers if h in self.players),
                    *self.view.on_picture(kill.killer_at),
                    *self.view.on_picture(kill.victim_at),
                    self.ids.weapons.get(kill.weapon or ""),
                    self.ids.abilities.get(cause or ""),
                    is_headshot,
                )

    def _damage(self) -> Iterator[tuple]:
        for now in self.rounds:
            for shot in now.shots:
                if shot.attacker not in self.players or shot.victim not in self.players:
                    continue
                source, amount, part = shot.hit
                yield (
                    now.number,
                    clock(shot.at, now),
                    self.players[shot.attacker],
                    self.players[shot.victim],
                    self.ids.teams[shot.attacker_team],
                    self.ids.teams[shot.victim_team],
                    self.ids.weapons.get(source),
                    self.ids.abilities.get(source),
                    amount,
                    BODY_PARTS.get(part or "", part),
                    *self.view.on_picture(shot.attacker_at),
                    *self.view.on_picture(shot.victim_at),
                )

    def _casts(self, casts: list[Cast]) -> Iterator[tuple]:
        rounds = self.feed.rounds_of(self.grid_id)
        starts = [r.started_at for r in rounds]
        voids = [v for v in self.feed.voids if v.game == self.grid_id]
        for cast in casts:
            before = bisect_right(starts, cast.at)
            if (
                cast.game != self.grid_id
                or not before
                or cast.event in self.feed.taken_back
                or cast.event in rounds[before - 1].returned
                or any(v.start <= cast.at <= v.end for v in voids)
            ):
                continue
            now = rounds[before - 1]
            is_thrown = at_buy(cast.at, now) and cast.ability not in self.setups
            if now.sides and cast.player in self.players and not is_thrown:
                look = [round(axis, 3) for axis in cast.look] if cast.look else [None] * 3
                yield (
                    now.number,
                    clock(cast.at, now),
                    self.players[cast.player],
                    self.team_of[cast.player],
                    self.ids.abilities[cast.ability],
                    *self.view.on_picture(cast.place),
                    *look,
                )

    def _spike(self) -> Iterator[tuple]:
        for now in self.rounds:
            for act in now.spike:
                yield *self._who(now, act), act.action, *self.view.on_picture(act.place)

    def _orbs(self) -> Iterator[tuple]:
        for now in self.rounds:
            for act in now.orbs:
                if act.player in self.players:
                    yield *self._who(now, act), *self.view.on_picture(act.place)

    def _who(self, now: RoundFeed, act: Act) -> tuple[int, float, int | None, int]:
        player = self.players.get(act.player or "")
        return now.number, clock(act.at, now), player, self.ids.teams[act.team]

    def _other_deaths(self) -> Iterator[tuple]:
        for now in self.rounds:
            decided_at = clock(now.won_at, now) if now.won_at else math.inf
            has_exploded = now.win is not None and now.win.win_type == EXPLOSION
            for _, at, player, by, kind in now.falls:
                if kind == REVIVED or player not in self.players:
                    continue
                t = clock(at, now)
                cause = kind
                if kind != TEAMMATE and has_exploded and t >= decided_at - JUST_BEFORE:
                    cause = "spike"
                killer = self.players.get(by or "")
                yield now.number, t, self.players[player], self.team_of[player], killer, cause

    def _revives(self) -> Iterator[tuple]:
        for now in self.rounds:
            for _, at, player, by, kind in now.falls:
                reviver = by or player
                if kind == REVIVED and player in self.players and reviver in self.players:
                    who = self.players[player], self.team_of[player], self.players[reviver]
                    yield now.number, clock(at, now), *who

    def _movement(self) -> Iterator[MovementRow]:
        for now in self.rounds:
            start = now.live_at or 0
            for player, track in now.tracks.items():
                walk = track.walk(start, now.won_at or now.last_seen)
                if not walk or player not in self.players:
                    continue
                shown = [self._picture_place(at) for at in walk]
                yield MovementRow(
                    self.id,
                    self.players[player],
                    now.number,
                    self.team_of[player],
                    [x for x, _ in shown],
                    [y for _, y in shown],
                )

    def _picture_place(self, at: Point | None) -> tuple[float | None, float | None]:
        x, y = self.view.on_picture(at and (round(at[0]), round(at[1])))
        return (None, None) if x is None or y is None else (_four_digits(x), _four_digits(y))


def at_buy(at: float, now: RoundFeed) -> bool:
    return now.live_at is not None and at < now.live_at


def clock(at: float, now: RoundFeed) -> float:
    return round(at - (now.live_at or 0), 2)


def _cause(now: RoundFeed, kill: Kill) -> tuple[str | None, bool | None]:
    t = clock(kill.at, now)
    last: list[Shot] = [
        shot
        for shot in now.shots
        if (shot.attacker, shot.victim) == (kill.killer, kill.victim)
        and t - JUST_BEFORE <= clock(shot.at, now) <= t + JUST_AFTER
    ]
    if kill.weapon is None:
        sources = [shot for shot in last if shot.hit.source not in NO_SOURCE]
        found = max(sources, key=lambda shot: clock(shot.at, now), default=None)
        return found and found.hit.source, None
    parts = [shot for shot in last if shot.hit.source == kill.weapon and shot.hit.body_part]
    found = max(parts, key=lambda shot: clock(shot.at, now), default=None)
    return None, found and found.hit.body_part == "head"


def _empty_last(value: object) -> tuple[bool, object]:
    return value is None, value if value is not None else 0


def _four_digits(value: float) -> float:
    return math.copysign(math.floor(abs(value) * 10_000 + 0.5), value) / 10_000
