from bisect import bisect_left
from collections import Counter, defaultdict
from itertools import pairwise
from math import floor
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.agents.abilities import CLASS_OF
from val_scout.core.map.minimaps import place
from val_scout.core.numbers.review import (
    CARD_GAMES,
    CARD_NEW_ROUNDS,
    CARD_OLD_ROUNDS,
    CARD_SHARE,
    CELL,
    GAMES_BEHIND_LINE,
    LEAGUE_GAMES,
    LINE_ROUNDS,
    LINE_SERIES,
    holds,
    is_line,
    passes_gate,
)
from val_scout.dao.reads.events import casts
from val_scout.dao.reads.games import event_starts, games, games_by_id
from val_scout.dao.reads.rounds import round_facts
from val_scout.dao.store import kept

if TYPE_CHECKING:
    from collections.abc import Collection, Iterator
    from datetime import datetime

    from val_scout.dao.reads.games import Game
    from val_scout.dao.store import Store

type Spot = tuple[str, int, int]
type Key = tuple[str, str, str]
type History = tuple[dict[Spot, tuple[int, Counter[int]]], int]


class Played(NamedTuple):
    game: int
    series: int
    event: str
    at: datetime
    rounds: int
    spots: dict[Spot, int]


class Line(NamedTuple):
    team: str
    series: int
    game: int
    map: str
    side: str
    spot: Spot
    rounds: int
    side_rounds: int
    held: bool
    league_x: int
    league_n: int


def _spots(store: Store, g: Game, team: str) -> dict[str, Counter[Spot]]:
    rounds = {
        (c.side, c.round, c.ability, floor(at.x / CELL), floor(at.y / CELL))
        for c in casts(store, g.map).get((g.game, team), ())
        if c.t >= 0 and c.u == c.u and c.ability in CLASS_OF and c.slot != "ultimate"
        for at in [place(g.map, c.u, c.v)]
    }
    found: dict[str, Counter[Spot]] = defaultdict(Counter)
    for side, _, ability, x, y in rounds:
        found[side][ability, x, y] += 1
    return found


class Ledger:
    def __init__(self, store: Store) -> None:
        self.event_start = event_starts(store)
        self.series_start: dict[int, datetime] = {}
        self.by: dict[Key, list[Played]] = defaultdict(list)
        for g in games(store):
            self.series_start.setdefault(g.series, g.started_at)
            for team in g.teams:
                facts = round_facts(store).get((g.game, team), {})
                spots = _spots(store, g, team)
                for side, n in sorted(Counter(r.side for r in facts.values()).items()):
                    found = Played(g.game, g.series, g.event_key, g.started_at, n, spots[side])
                    self.by[team, g.map, side].append(found)
        self.starts = {key: [p.at for p in played] for key, played in self.by.items()}

    def before(self, key: Key, start: datetime) -> list[Played]:
        return self.by[key][: bisect_left(self.starts[key], start)]

    @staticmethod
    def history(prior: list[Played]) -> History:
        found: dict[Spot, tuple[int, Counter[int]]] = {}
        total = 0
        for r in prior:
            total += r.rounds
            for spot, n in r.spots.items():
                rounds, by_series = found.setdefault(spot, (0, Counter()))
                by_series[r.series] += n
                found[spot] = (rounds + n, by_series)
        return found, total

    def lines(self) -> Iterator[Line]:
        order = sorted(
            (
                (p.at, team, m, side, p)
                for (team, m, side), played in self.by.items()
                for p in played
            ),
            key=lambda z: (*z[:4], z[4].game),
        )
        by_series: dict[int, list[tuple[str, str, str, Played]]] = defaultdict(list)
        for _, team, m, side, p in order:
            by_series[p.series].append((team, m, side, p))
        used: Counter[tuple[str, str, Spot]] = Counter()
        count: Counter[tuple[str, str]] = Counter()
        pointer = 0
        for series in sorted(by_series, key=lambda s: (self.series_start[s], s)):
            start = self.series_start[series]
            while pointer < len(order) and order[pointer][0] < start:
                _, _, m, side, p = order[pointer]
                count[m, side] += 1
                used.update((m, side, spot) for spot in p.spots)
                pointer += 1
            for team, m, side, p in by_series[series]:
                prior = [q for q in self.before((team, m, side), start) if q.series != series]
                if len(prior) < GAMES_BEHIND_LINE:
                    continue
                found, total = self.history(prior)
                for spot, (rounds, from_series) in found.items():
                    if not is_line(rounds, len(from_series), rounds / total):
                        continue
                    own = sum(spot in q.spots for q in prior)
                    league_n = count[m, side] - len(prior)
                    if league_n < LEAGUE_GAMES:
                        continue
                    league_x = max(0, used[m, side, spot] - own)
                    yield Line(
                        team,
                        series,
                        p.game,
                        m,
                        side,
                        spot,
                        rounds,
                        total,
                        spot in p.spots,
                        league_x,
                        league_n,
                    )

    def concentrations(self) -> Iterator[tuple[str, bool, int, bool]]:
        for key, played in self.by.items():
            team = key[0]
            events: dict[str, list[Played]] = defaultdict(list)
            for r in played:
                events[r.event].append(r)
            for event, here in events.items():
                start = self.event_start[event]
                prior = self.before(key, start)
                if len(prior) < GAMES_BEHIND_LINE:
                    continue
                found, _ = self.history(prior)
                seen = {spot for r in here for spot in r.spots}
                for spot, (rounds, from_series) in found.items():
                    if rounds >= LINE_ROUNDS and len(from_series) >= LINE_SERIES:
                        yield team, passes_gate(from_series), rounds, spot in seen

    def cards(self) -> Iterator[tuple[str, bool, bool]]:
        for key, played in self.by.items():
            team = key[0]
            events: dict[str, list[Played]] = defaultdict(list)
            for r in played:
                events[r.event].append(r)
            order = sorted(events, key=lambda e: self.event_start[e])
            for previous, event in pairwise(order):
                start, next_start = self.event_start[previous], self.event_start[event]
                old = self.before(key, start)
                newer = [r for r in events[previous] if r.at < next_start]
                later = events[event]
                n_new, n_later = sum(r.rounds for r in newer), sum(r.rounds for r in later)
                if len(old) < CARD_GAMES or n_new < CARD_NEW_ROUNDS or n_later < CARD_NEW_ROUNDS:
                    continue
                found, n_old = self.history(old)
                if n_old < CARD_OLD_ROUNDS:
                    continue
                for spot, (rounds, from_series) in found.items():
                    older_rate = rounds / n_old
                    if rounds < LINE_ROUNDS or len(from_series) < LINE_SERIES:
                        continue
                    if older_rate < CARD_SHARE:
                        continue
                    newer_rate = sum(r.spots.get(spot, 0) for r in newer) / n_new
                    later_rate = sum(r.spots.get(spot, 0) for r in later) / n_later
                    yield team, holds(older_rate, newer_rate), holds(older_rate, later_rate)


def by_newest_event(store: Store, found: Collection[int]) -> tuple[set[int], set[int]]:
    if not found:
        return set(), set()
    begins = {game: event_starts(store)[games_by_id(store)[game].event_key] for game in found}
    newest = max(begins.values())
    older = {game for game in found if games_by_id(store)[game].started_at < newest}
    return older, {game for game, start in begins.items() if start == newest}


@kept
def lines(store: Store) -> dict[tuple[str, int], list[Line]]:
    found: dict[tuple[str, int], list[Line]] = defaultdict(list)
    for line in Ledger(store).lines():
        found[line.team, line.series].append(line)
    return dict(found)
