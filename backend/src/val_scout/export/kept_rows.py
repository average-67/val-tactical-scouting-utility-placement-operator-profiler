# Keep only team x map x event units of `MIN_GAMES` maps or more (services/rows.py `kept`).
# Omit smaller units at every level so subtraction cannot reveal one game.
# Teams are slugs and players handles, as in every answer.

from collections import Counter
from functools import cache
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.floor import MIN_GAMES
from val_scout.core.windows import OPPONENT
from val_scout.dao.build_reads import kept as kept_reads
from val_scout.dao.run_cache import per_run
from val_scout.services import rows

if TYPE_CHECKING:
    from datetime import datetime

    from sqlalchemy import Connection


class Kept(NamedTuple):
    team: str
    game: str
    map: str
    window: str
    label: str  # the window's name: "All games", the season, or the event
    kind: str


class KeptGame(NamedTuple):
    team: str
    game: str
    series: str
    name: str  # the team's name in that game
    started_at: datetime | None
    won: bool | None


class KeptRoster(NamedTuple):
    team: str
    game: str
    map: str
    player: str
    agent: str | None


def _slugs(conn: Connection) -> dict[str, str]:
    return {gid: team for team, gid in rows.team_ids(conn).items()}


def _kept(conn: Connection) -> list[Kept]:
    k, slugs = rows.kept(conn), _slugs(conn)
    return [
        Kept(slugs[t], g, m, w, lb, kind) for t, g, m, w, lb, kind in kept_reads.kept_rows(conn, k)
    ]


# each kept team-game once per window it falls in; the windows of one opponent are
# `opponent_windows`
@per_run
@cache
def windows(conn: Connection) -> list[Kept]:
    return [k for k in _kept(conn) if k.kind != OPPONENT]


# each kept team-game once per opponent window ("<window>><opponent>")
@per_run
@cache
def opponent_windows(conn: Connection) -> list[Kept]:
    return [k for k in _kept(conn) if k.kind == OPPONENT]


def window_membership(conn: Connection) -> list[tuple[str, str, str, str, str]]:
    w, k, slugs = rows.windows(conn), rows.kept(conn), _slugs(conn)
    found = kept_reads.membership(conn, w, k)
    return [(slugs[t], game, m, window, kind) for t, game, m, window, kind in found]


# each kept team-game once
@per_run
@cache
def team_games(conn: Connection) -> list[KeptGame]:
    u, slugs = rows.units(conn), _slugs(conn)
    return [KeptGame(slugs[t], *rest) for t, *rest in kept_reads.team_games(conn, u)]


# the series rows of the series a team has a kept game in: (team, started_at, series, won, event)
def team_series(conn: Connection) -> list[tuple[str, datetime | None, str, bool | None, str]]:
    u, slugs = rows.units(conn), _slugs(conn)
    return [(slugs[t], *rest) for t, *rest in kept_reads.team_series(conn, u)]


@per_run
@cache
def team_rosters(conn: Connection) -> list[KeptRoster]:
    u, slugs, names = rows.units(conn), _slugs(conn), rows.handles(conn)
    return [
        KeptRoster(slugs[t], g, m, names.get(p, p), agent)
        for t, g, m, p, agent in kept_reads.team_rosters(conn, u)
    ]


# Each player's (team, game, map, window) in kept units where the player meets `MIN_GAMES`: the
# only source of player rows.
def kept_players(conn: Connection) -> list[tuple[str, str, str, str, str]]:
    k, slugs, names = rows.kept(conn), _slugs(conn), rows.handles(conn)
    found = [
        (slugs[t], g, m, w, names.get(p, p)) for t, g, m, w, p in kept_reads.kept_players(conn, k)
    ]
    maps = Counter((t, m, w, p) for t, _, m, w, p in found)
    return [(t, g, m, w, p) for t, g, m, w, p in found if maps[t, m, w, p] >= MIN_GAMES]


# the latest event (a window label, never a date): every answer counts games up to it
def data_cut(conn: Connection) -> str:
    return kept_reads.latest_event(conn) or ""
