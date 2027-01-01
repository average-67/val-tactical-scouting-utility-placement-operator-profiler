from collections import Counter, defaultdict
from typing import TYPE_CHECKING, Any, NamedTuple

from sqlalchemy import func, select

from val_scout.core.rules import HALF_ROUNDS
from val_scout.core.windows import patch_range, patch_version, scope_parts
from val_scout.dao import tables as t
from val_scout.dao.store import kept

if TYPE_CHECKING:
    from collections.abc import Iterable
    from datetime import datetime

    from val_scout.dao.store import Store

type Row = dict[str, Any]


class Game(NamedTuple):
    game: int
    series: int
    game_number: int
    map: str
    patch: str | None
    started_at: datetime
    event: str
    event_key: str
    league: str
    season: int
    team_1: str
    team_2: str
    rounds_1: int
    rounds_2: int
    winner: str
    stage: str | None
    best_of: int | None
    detail: bool

    @property
    def teams(self) -> tuple[str, str]:
        return self.team_1, self.team_2

    @property
    def day(self) -> str:
        return self.started_at.date().isoformat()

    def opponent(self, team: str) -> str:
        return self.team_2 if team == self.team_1 else self.team_1

    def rounds_won(self, team: str) -> int:
        return self.rounds_1 if team == self.team_1 else self.rounds_2

    def rounds_lost(self, team: str) -> int:
        return self.rounds_won(self.opponent(team))


class Seat(NamedTuple):
    game: int
    team: str
    player: int
    agent: str | None
    kills: int
    deaths: int
    assists: int
    orbs: int


@kept
def games(store: Store) -> list[Game]:
    c = t.games.c
    query = select(*(c[name] for name in Game._fields)).where(store.in_scope(t.games))
    query = query.order_by(c.started_at, c.series, c.game_number, c.game)
    return [Game(*row) for row in store.rows(query)]


@kept
def games_by_id(store: Store) -> dict[int, Game]:
    return {g.game: g for g in games(store)}


@kept
def games_of(store: Store) -> dict[str, list[Game]]:
    found: dict[str, list[Game]] = defaultdict(list)
    for g in games(store):
        for team in g.teams:
            found[team].append(g)
    return dict(found)


@kept
def series_games(store: Store) -> dict[int, list[Game]]:
    found: dict[int, list[Game]] = defaultdict(list)
    for g in games(store):
        found[g.series].append(g)
    return dict(found)


def games_in(played: Iterable[Game], key: str) -> list[Game]:
    span, scopes = patch_range(key), scope_parts(key)
    return [
        g
        for g in played
        if (not scopes or str(g.season) in scopes or g.event_key in scopes)
        and (span is None or (g.patch and span[0] <= patch_version(g.patch) <= span[1]))
    ]


@kept
def window_games(store: Store, window: str, map_name: str | None = None) -> list[Game]:
    return [g for g in games_in(games(store), window) if map_name in (None, g.map)]


@kept
def seats(store: Store) -> dict[tuple[int, str], list[Seat]]:
    c = t.rosters.c
    counted = (func.coalesce(c[name], 0) for name in Seat._fields[4:])
    query = select(c.game, c.team, c.player, c.agent, *counted).where(store.in_scope(t.rosters))
    found: dict[tuple[int, str], list[Seat]] = defaultdict(list)
    for row in store.rows(query.order_by(c.game, c.team, c.player)):
        seat = Seat(*row)
        found[seat.game, seat.team].append(seat)
    return dict(found)


class SideRounds(NamedTuple):
    game: int
    team: str
    side: str
    won: int
    played: int
    half_won: int
    half_played: int


@kept
def side_rounds(store: Store) -> dict[tuple[int, str], list[SideRounds]]:
    c = t.rounds.c
    half = c.round <= HALF_ROUNDS
    keys = (c.game, c.team, c.side)
    query = (
        select(
            *keys,
            func.count().filter(c.won),
            func.count(),
            func.count().filter(c.won, half),
            func.count().filter(half),
        )
        .where(store.in_scope(t.rounds))
        .group_by(*keys)
        .order_by(*keys)
    )
    found: dict[tuple[int, str], list[SideRounds]] = defaultdict(list)
    for row in store.rows(query):
        found[row.game, row.team].append(SideRounds(*row))
    return dict(found)


@kept
def event_starts(store: Store) -> dict[str, datetime]:
    found: dict[str, datetime] = {}
    for g in games(store):
        found.setdefault(g.event_key, g.started_at)
    return found


def seasons(store: Store) -> list[int]:
    return sorted({g.season for g in games(store)})


def latest_event(store: Store) -> str | None:
    found = games(store)
    return found[-1].event if found else None


@kept
def map_names(store: Store) -> list[str]:
    return sorted({g.map for g in games(store)})


@kept
def team_facts(store: Store) -> dict[str, Row]:
    played = games_of(store)
    found = store.dicts(select(t.teams).where(t.teams.c.tracked))
    return {row["team"]: row for row in found if row["team"] in played}


@kept
def tracked_teams(store: Store) -> dict[str, str]:
    return {team: row["name"] for team, row in team_facts(store).items()}


@kept
def handles(store: Store) -> dict[int, str]:
    names: dict[int, str] = {}
    used: Counter[str] = Counter()
    for player, name in store.rows(
        select(t.players.c.player, t.players.c.name).order_by(t.players.c.player)
    ):
        used[name] += 1
        names[player] = name if used[name] == 1 else f"{name}-{used[name]}"
    return names


@kept
def player_places(store: Store) -> dict[str, Row]:
    names = handles(store)
    query = select(t.players).where(t.players.c.region.is_not(None))
    return {
        names[row["player"]].lower(): {"country": row["country"], "region": row["region"]}
        for row in store.dicts(query)
    }
