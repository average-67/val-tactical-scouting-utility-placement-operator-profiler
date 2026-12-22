from bisect import bisect_left
from collections import Counter, defaultdict
from functools import cache
from itertools import pairwise
from operator import attrgetter
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.review import (
    CARD_GAMES,
    CARD_NEW_ROUNDS,
    CARD_OLD_ROUNDS,
    CARD_SHARE,
    GAMES_BEHIND_LINE,
    LEAGUE_GAMES,
    LINE_ROUNDS,
    LINE_SERIES,
    holds,
    is_line,
    passes_gate,
)
from val_scout.dao.build_reads import ledger as ledger_reads
from val_scout.dao.run_cache import per_run
from val_scout.services import rows

if TYPE_CHECKING:
    from collections.abc import Collection, Iterator
    from datetime import datetime

    from sqlalchemy import Connection, Subquery

type Spot = tuple[str, int, int]  # ability, cell x, cell y
type Key = tuple[str, str, str]  # team, map, side
type History = tuple[dict[Spot, tuple[int, Counter[str]]], int]


class Played(NamedTuple):
    game: str
    series: str
    event: str
    at: datetime
    rounds: int
    spots: dict[Spot, int]


class Line(NamedTuple):
    team: str
    series: str
    game: str
    map: str
    side: str
    spot: Spot
    rounds: int
    side_rounds: int
    held: bool
    league_x: int
    league_n: int


class Ledger:
    def __init__(self, conn: Connection, u: Subquery) -> None:
        meta = {(g, t): (s, m, e, at) for g, t, s, m, e, at in ledger_reads.games(conn, u)}
        self.series_start: dict[str, datetime] = {}
        self.event_start: dict[str, datetime] = {}
        for series, _, event, at in meta.values():
            self.series_start[series] = min(at, self.series_start.get(series, at))
            self.event_start[event] = min(at, self.event_start.get(event, at))
        found: dict[tuple[str, str, str], dict[Spot, int]] = defaultdict(dict)
        for game, team, side, ability, cx, cy, n in ledger_reads.spot_rounds(conn, u):
            found[game, team, side][ability, cx, cy] = n
        self.by: dict[Key, list[Played]] = defaultdict(list)
        self.maps: dict[tuple[str, str], str] = {}
        for game, team, side, n in ledger_reads.side_rounds(conn, u):
            series, m, event, at = meta[game, team]
            spots = found.get((game, team, side), {})
            self.by[team, m, side].append(Played(game, series, event, at, n, spots))
            self.maps[game, team] = m
        self.starts: dict[Key, list[datetime]] = {}
        for key, played in self.by.items():
            played.sort(key=attrgetter("at", "game"))
            self.starts[key] = [p.at for p in played]

    def before(self, key: Key, start: datetime) -> list[Played]:
        return self.by[key][: bisect_left(self.starts[key], start)]

    @staticmethod
    def history(prior: list[Played]) -> History:
        found: dict[Spot, tuple[int, Counter[str]]] = {}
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
        by_series: dict[str, list[tuple[str, str, str, Played]]] = defaultdict(list)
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
        for key, games in self.by.items():
            team = key[0]
            events: dict[str, list[Played]] = defaultdict(list)
            for r in games:
                events[r.event].append(r)
            for event, here in events.items():
                start = self.event_start[event]
                prior = self.before(key, start)  # games, not events: events overlap
                if len(prior) < GAMES_BEHIND_LINE:
                    continue
                found, _ = self.history(prior)
                seen = {spot for r in here for spot in r.spots}
                for spot, (rounds, from_series) in found.items():
                    if rounds >= LINE_ROUNDS and len(from_series) >= LINE_SERIES:
                        yield team, passes_gate(from_series), rounds, spot in seen

    def cards(self) -> Iterator[tuple[str, bool, bool]]:
        for key, games in self.by.items():
            team = key[0]
            events: dict[str, list[Played]] = defaultdict(list)
            for r in games:
                events[r.event].append(r)
            order = sorted(events, key=lambda e: self.event_start[e])
            for previous, event in pairwise(order):
                start, next_start = self.event_start[previous], self.event_start[event]
                old = self.before(key, start)  # games, not events: events overlap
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


class GameInfo(NamedTuple):
    series: dict[str, str]
    event: dict[str, str]
    event_start: dict[str, datetime]
    map: dict[str, str]
    buy: dict[tuple[str, int, str], str]  # (game, round, team) -> buy kind
    at: dict[str, datetime]


# the games of the newest event, and those before its start: events overlap, so a game of an older
# event played after that start is in neither
def by_newest_event(games: Collection[str], info: GameInfo) -> tuple[set[str], set[str]]:
    if not games:
        return set(), set()
    newest = max(info.event_start[info.event[g]] for g in games)
    older = {g for g in games if info.at[g] < newest}
    return older, {g for g in games if info.event_start[info.event[g]] == newest}


@per_run
@cache
def game_info(conn: Connection) -> GameInfo:
    series: dict[str, str] = {}
    event: dict[str, str] = {}
    start: dict[str, datetime] = {}
    maps: dict[str, str] = {}
    started: dict[str, datetime] = {}
    for game, _, s, m, e, at in ledger_reads.games(conn, rows.units(conn)):
        series[game], event[game], maps[game] = s, e, m
        start[e] = min(at, start.get(e, at))
        started[game] = min(at, started.get(game, at))
    u = rows.units(conn)
    buys = {(g, r, t): b for g, r, t, b in ledger_reads.round_buys(conn, u)}
    return GameInfo(series, event, start, maps, buys, started)
