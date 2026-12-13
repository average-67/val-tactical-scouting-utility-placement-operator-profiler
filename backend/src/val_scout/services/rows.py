# Keep MIN_GAMES maps per team x map x event, counted within one level, so windows nest and no
# window minus another exposes one game.
# Every cached read here and in the feature modules is kept per connection for one export run
# (`dao/run_cache.py`).

import re
from datetime import UTC, datetime
from functools import cache
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.last import LASTS, LastGame, LastRanges, last_key, plan_last
from val_scout.core.ranges import RangeGame, TeamRanges, plan
from val_scout.core.windows import ALL
from val_scout.dao.build_reads import units as units_read
from val_scout.dao.run_cache import per_run

if TYPE_CHECKING:
    from collections.abc import Callable, Iterable

    from sqlalchemy import Connection, Subquery, Table

UNIT = units_read.UNIT


@per_run
@cache
def event_keys(conn: Connection) -> dict[tuple[str, str | None], str]:
    found = units_read.team_events(conn)
    events: dict[str, set[str | None]] = {}
    reserved: dict[str, set[str]] = {}
    for team, event, year in found:
        events.setdefault(team, set()).add(event)
        if year is not None:
            reserved.setdefault(team, set()).add(year)
    keys = {}
    for team, names in events.items():
        used = {ALL, *map(last_key, LASTS), *reserved.get(team, set())}
        for event in sorted(names, key=lambda name: (name is not None, name or "")):
            base = slug(event or "")
            key, suffix = base, 2
            while key in used:
                key = f"{base}-{suffix}"
                suffix += 1
            keys[team, event] = key
            used.add(key)
    return keys


def season_of(event: str | None, started_at: datetime | None) -> str:
    found = re.search(r"(20\d\d)", event or "")
    if found:
        return found.group(1)
    return str(started_at.astimezone(UTC).year) if started_at else ""


# team -> its patch ranges (core/ranges.py): from the raw tables, since `kept` is built on them. A
# team with a game of no patch gets none.
@per_run
@cache
def range_plan(conn: Connection) -> dict[str, TeamRanges]:
    keys = event_keys(conn)
    players: dict[tuple[str, str], set[str]] = {}
    for game, team, player in units_read.game_players(conn):
        players.setdefault((game, team), set()).add(player)
    by_team: dict[str, list[RangeGame]] = {}
    unpatched: set[str] = set()
    for game, team, m, event, patch, started in units_read.range_games(conn):
        year = season_of(event, started)
        if not patch:
            unpatched.add(team)
            continue
        found = RangeGame(
            game,
            patch,
            (m, event or "", year),
            frozenset(players.get((game, team), ())),
            year,
            keys[team, event],
        )
        by_team.setdefault(team, []).append(found)
    out = {}
    for team, found in sorted(by_team.items()):
        if team in unpatched:
            continue
        # the windows that exist besides the ranges, with the games of each: a range with the same
        # games is their alias (the first of all, a season, an event names the set)
        names: dict[frozenset[str], str] = {frozenset(g.game for g in found): ALL}
        for s in sorted({g.season for g in found}):
            names.setdefault(frozenset(g.game for g in found if g.season == s), s)
        for e in sorted({g.event for g in found}):
            names.setdefault(frozenset(g.game for g in found if g.event == e), e)
        fixed = {
            frozenset(g.game for g in found if g.season == s) for s in {g.season for g in found}
        }
        fixed |= {
            frozenset(g.game for g in found if g.event == e) for e in {g.event for g in found}
        }
        fixed.add(frozenset(g.game for g in found))
        out[team] = plan(found, fixed, names)
    return out


class GameRow(NamedTuple):
    game: str
    series: str
    number: int | None
    map_name: str
    event: str | None
    started: datetime | None


# team -> its last-N windows (core/last.py), from the raw tables like `range_plan`; every valid map
# counts, ordered by its series' first start, then the series, then the map number
@per_run
@cache
def last_plan(conn: Connection) -> dict[str, LastRanges]:
    keys, ranges = event_keys(conn), range_plan(conn)
    found: dict[str, list[GameRow]] = {}
    for game, team, series, number, m, event, started in units_read.last_games(conn):
        found.setdefault(team, []).append(GameRow(game, series, number, m, event, started))
    oldest = datetime.min.replace(tzinfo=UTC)
    out = {}
    for team, mine in sorted(found.items()):
        # a series starts at its earliest known map start; undated ones count only when none is
        began: dict[str, datetime] = {}
        for r in mine:
            if r.started is not None:
                began[r.series] = min(began.get(r.series, r.started), r.started)
        for r in mine:
            began.setdefault(r.series, oldest)
        mine.sort(key=lambda r: (began[r.series], r.series, r.number or 0, r.game))
        games = [
            LastGame(r.game, (r.map_name, r.event or "", season_of(r.event, r.started)))
            for r in mine
        ]
        fixed = {frozenset(g.game for g in games)}
        tr = ranges.get(team)
        fixed |= {s.games for s in tr.served.values()} if tr else set()
        fixed |= _levels(team, mine, keys)
        out[team] = plan_last(games, fixed)
    return out


# the games of each season and each event of one team, as sets
def _levels(
    team: str, mine: list[GameRow], keys: dict[tuple[str, str | None], str]
) -> set[frozenset[str]]:
    seasons: dict[str, set[str]] = {}
    events: dict[str, set[str]] = {}
    for r in mine:
        seasons.setdefault(season_of(r.event, r.started), set()).add(r.game)
        events.setdefault(keys[team, r.event], set()).add(r.game)
    return {frozenset(g) for g in (*seasons.values(), *events.values())}


# the window a team's league figures are read in: a last-N window compares with the league of the
# latest season its maps fall in (other teams' last N maps are not the same stretch of games)
def league_window(conn: Connection, team: str, window: str) -> str:
    found = last_plan(conn).get(team)
    return found.seasons.get(window, window) if found else window


@per_run
@cache
def windows(conn: Connection) -> Table:
    return units_read.windows(
        conn, event_keys(conn), range_plan(conn), last_plan(conn), team_ids(conn)
    )


@per_run
@cache
def kept(conn: Connection) -> Table:
    return units_read.kept(conn, windows(conn))


@per_run
@cache
def units(conn: Connection) -> Subquery:
    return units_read.units(kept(conn))


def slug(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-") or "team"


def handle(name: str) -> str:
    return name.strip() or "player"


class NameRow(NamedTuple):
    id: str
    name: str | None
    at: datetime | None


# Public keys from each ID's latest name, unique by ID order: a second "Cloud9" is "cloud9-2".
# `names` holds (ID, name, started at) rows; a row without a time counts as the oldest.
def public_keys(
    names: Iterable[tuple[str, str | None, datetime | None]], make: Callable[[str], str]
) -> dict[str, str]:
    found = sorted((NameRow(str(i), n, at) for i, n, at in names), key=lambda r: r.id)
    timed = sorted((r for r in found if r.at is not None), key=lambda r: r.at, reverse=True)
    latest: dict[str, str | None] = {}
    for gid, name, _ in [*timed, *(r for r in found if r.at is None)]:
        latest.setdefault(gid, name)
    keys: dict[str, str] = {}
    seen: dict[str, int] = {}
    used: set[str] = set()
    for gid in sorted(latest):
        base = make(latest[gid] or "")
        number = seen.get(base, 0) + 1
        key = base if number == 1 else f"{base}-{number}"
        while key in used:
            number += 1
            key = f"{base}-{number}"
        seen[base] = number
        used.add(key)
        keys[gid] = key
    return keys


@per_run
@cache
def team_ids(conn: Connection) -> dict[str, str]:
    return {key: gid for gid, key in public_keys(units_read.team_names(conn), slug).items()}


@per_run
@cache
def handles(conn: Connection) -> dict[str, str]:
    return public_keys(units_read.player_names(conn), handle)
