# Every cached read here and in the feature modules is kept per connection for one export run
# (`dao/run_cache.py`).

import re
import unicodedata
from collections import Counter
from datetime import UTC, datetime
from functools import cache
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.game import STARTER
from val_scout.core.ranges import RangeGame, TeamRanges, plan
from val_scout.core.settings import GRID, Settings
from val_scout.core.windows import ALL, FACING, facing, split_opponent
from val_scout.dao.build_reads import kept as kept_reads
from val_scout.dao.build_reads import rounds as round_reads
from val_scout.dao.build_reads import units as units_read
from val_scout.dao.run_cache import per_run

HOME = "Cloud9"
LINEUP = 5
PAGES = Settings.from_env().pages

if TYPE_CHECKING:
    from collections.abc import Callable, Iterable, Mapping

    from sqlalchemy import Connection, Subquery, Table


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
        used = {ALL, *reserved.get(team, set())}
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


def competition(event: str | None) -> str:
    return (event or "").split(" - ", maxsplit=1)[0]


# team -> its patch ranges (core/ranges.py): from the raw tables, since the windows are built on
# them. A team with a game of no patch gets none.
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


# the IDs of the teams with a page: those of the starter data, or those with a game in a page event
# and every team that played Cloud9; None when no pages are set (every team). Every game still
# counts in the league figures and the tests: only the opponent windows are made for these teams
# alone.
@per_run
@cache
def page_team_ids(conn: Connection) -> frozenset[str] | None:
    if not PAGES:
        return None
    played = kept_reads.team_events(conn).all()
    if STARTER in PAGES:
        return frozenset(team for team, *_, source in played if source == GRID)
    home = {team for team, name, *_ in played if name == HOME}
    found = {
        team
        for team, _, opponent, event, _ in played
        if competition(event) in PAGES or team in home or opponent in home
    }
    return frozenset(found)


@per_run
@cache
def windows(conn: Connection) -> Table:
    page = page_team_ids(conn)
    selected_opponents = {k: g for k, g in team_ids(conn).items() if page is None or g in page}
    return units_read.windows(conn, event_keys(conn), range_plan(conn), selected_opponents)


def kept(conn: Connection) -> Table:
    return windows(conn)


# the windows for a league figure: `kept`, and what each team's opponents did in its games
@per_run
@cache
def counted(conn: Connection) -> Table:
    return units_read.counted(conn, kept(conn))


# who a `counted` row is added to: its team and every team (""), or only what its opponent faced
def owners(team: str, window: str) -> tuple[str, ...]:
    return ("",) if FACING in window else (team, "")


# The league beside a team's figure: the games of the window the team did not play. `sums` is over
# `counted` by `owners`: every team, less the team's own rows and its opponents' in the same games.
def league[K](sums: Mapping[tuple, Counter[K]], team: str, window: str, *rest: str) -> Counter[K]:
    out = sums.get(("", window, *rest), Counter())
    return (
        out
        - sums.get((team, window, *rest), Counter())
        - sums.get(("", facing(window, team), *rest), Counter())
    )


@per_run
@cache
def opponents(conn: Connection) -> dict[tuple[str, str], str]:
    return units_read.opponents(conn)


@per_run
@cache
def units(conn: Connection) -> Subquery:
    return units_read.units(kept(conn))


# accents fold to their letters ("KRÜ" is "kru"), as DuckDB's strip_accents does for event keys
def slug(name: str) -> str:
    folded = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", folded.lower()).strip("-") or "team"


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


# a name of digits only ("100") would make a key that reads like a GRID id: the leak scan stops it
def _worded(make: Callable[[str], str], word: str) -> Callable[[str], str]:
    def key(name: str) -> str:
        made = make(name)
        return f"{word}-{made}" if made.isdigit() else made

    return key


@per_run
@cache
def team_ids(conn: Connection) -> dict[str, str]:
    teams = public_keys(units_read.team_names(conn), _worded(slug, "team"))
    return {key: gid for gid, key in teams.items()}


@per_run
@cache
def handles(conn: Connection) -> dict[str, str]:
    return public_keys(units_read.player_names(conn), _worded(handle, "player"))


@per_run
@cache
def _lineups(conn: Connection) -> dict[tuple[str, str], dict[str, str]]:
    names = handles(conn)
    out: dict[tuple[str, str], dict[str, str]] = {}
    for team, window, player in round_reads.latest_players(conn, kept(conn), LINEUP):
        if player in names:
            out.setdefault((team, window), {})[player] = names[player]
    return out


# ID -> handle of the team's current five in a window: an older event names the five of its own
# last map. Against one opponent it is the five of the base window.
def lineup(conn: Connection, team: str, window: str) -> dict[str, str]:
    return _lineups(conn).get((team, split_opponent(window)[0]), {})
