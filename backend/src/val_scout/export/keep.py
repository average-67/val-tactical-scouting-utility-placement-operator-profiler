# The kept part of the build database, as plain rows: only team x map x event units of
# `MIN_GAMES` maps or more (services/rows.py `units`, the rule in SQL).
#
# A smaller unit is left out of every level (all, season and event alike), so no level minus
# another gives back one game. Teams are slugs and players handles here, as in every answer.

from collections import Counter
from functools import cache
from typing import TYPE_CHECKING, NamedTuple

from sqlalchemy import and_, select

from val_scout.core.floor import MIN_GAMES
from val_scout.dao.build_schema import game_team, games, loadouts, rosters, series_team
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


# each kept team-game once per window it falls in
@cache
def windows(conn: Connection) -> list[Kept]:
    k, slugs = rows.kept(), _slugs(conn)
    query = select(k.c.team_id, k.c.game_id, k.c.map, k.c.window, k.c.label)
    return [Kept(slugs[t], g, m, w, lb) for t, g, m, w, lb in conn.execute(query)]


# each kept team-game once
@cache
def team_games(conn: Connection) -> list[KeptGame]:
    u, gt, slugs = rows.units(), game_team.c, _slugs(conn)
    query = select(gt.team_id, gt.game_id, gt.series_id, gt.team_name, gt.started_at, gt.won)
    query = query.join_from(
        game_team, u, and_(gt.game_id == u.c.game_id, gt.team_id == u.c.team_id)
    )
    return [KeptGame(slugs[t], *rest) for t, *rest in conn.execute(query)]


# the series rows of the series a team has a kept game in: (team, started_at, series, won, event)
def team_series(conn: Connection) -> list[tuple[str, datetime | None, str, bool | None, str]]:
    u, st, slugs = rows.units(), series_team.c, _slugs(conn)
    pairs = select(u.c.series_id, u.c.team_id).distinct().subquery()
    query = select(st.team_id, st.started_at, st.series_id, st.won, st.event).join_from(
        series_team, pairs, and_(st.series_id == pairs.c.series_id, st.team_id == pairs.c.team_id)
    )
    return [(slugs[t], *rest) for t, *rest in conn.execute(query)]


# the kept roster rows: who played which agent in a kept team-game
@cache
def team_rosters(conn: Connection) -> list[KeptRoster]:
    u, r, slugs, names = rows.units(), rosters.c, _slugs(conn), rows.handles(conn)
    query = select(r.team_id, r.game_id, u.c.map, r.player_id, r.character_name).join_from(
        rosters, u, and_(r.game_id == u.c.game_id, r.team_id == u.c.team_id)
    )
    return [
        KeptRoster(slugs[t], g, m, names.get(p, p), agent)
        for t, g, m, p, agent in conn.execute(query)
    ]


# Each player's (team, game, map) in kept units where the player has `MIN_GAMES` maps: the only
# source of player rows.
def kept_players(conn: Connection) -> list[tuple[str, str, str, str]]:
    u, lo, slugs, names = rows.units(), loadouts.c, _slugs(conn), rows.handles(conn)
    query = (
        select(lo.team_id, lo.game_id, u.c.map, u.c.event, lo.player_id)
        .distinct()
        .join_from(loadouts, u, and_(lo.game_id == u.c.game_id, lo.team_id == u.c.team_id))
    )
    found = [(slugs[t], g, m, e, names.get(p, p)) for t, g, m, e, p in conn.execute(query)]
    maps = Counter((t, m, e, p) for t, _, m, e, p in found)
    return [(t, g, m, p) for t, g, m, e, p in found if maps[t, m, e, p] >= MIN_GAMES]


# the latest event (a window label, never a date): every answer counts games up to it
def data_cut(conn: Connection) -> str:
    g = games.c
    query = select(g.event).order_by(g.started_at.desc().nulls_last(), g.game_id.desc()).limit(1)
    return conn.execute(query).scalar_one_or_none() or ""
