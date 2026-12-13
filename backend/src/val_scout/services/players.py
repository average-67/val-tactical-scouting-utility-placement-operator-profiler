# Players count only in units (team x map x event) where they played MIN_GAMES maps.

from collections import Counter, defaultdict
from functools import cache
from typing import TYPE_CHECKING

from sqlalchemy import and_, func, select

from val_scout.core.evidence import Rate
from val_scout.core.floor import MIN_GAMES
from val_scout.core.order import ranked
from val_scout.dao.build_schema import loadouts
from val_scout.schemas.enums import Unit
from val_scout.schemas.players import AgentRate, Player, PlayersOut
from val_scout.services import rows
from val_scout.services.reads import per_run

if TYPE_CHECKING:
    from sqlalchemy import Connection

SHOWN = 7  # players listed, most maps first


class Pools:
    def __init__(self) -> None:
        self.maps: Counter[str] = Counter()  # player -> maps
        self.agents: dict[str, Counter[str]] = defaultdict(Counter)  # player -> agent -> maps
        self.team_maps = 0


type Slice = tuple[str, str, str]  # team, window, map ("" for all maps)


@per_run
@cache
def pools(conn: Connection) -> dict[Slice, Pools]:
    k, lo = rows.kept(conn), loadouts.c
    played = (
        select(lo.game_id, lo.team_id, lo.player_id, lo.agent, k.c.map, k.c.window)
        .distinct()
        .join_from(loadouts, k, and_(lo.game_id == k.c.game_id, lo.team_id == k.c.team_id))
        .subquery()
    )
    p = played.c
    player_games = select(p.game_id, p.team_id, p.player_id, p.map, p.window).distinct().subquery()
    pg = player_games.c
    maps = func.count().over(partition_by=(pg.team_id, pg.map, pg.window, pg.player_id))
    counted = select(pg.game_id, pg.team_id, pg.player_id, pg.window, maps.label("maps")).subquery()
    on = and_(
        p.game_id == counted.c.game_id,
        p.team_id == counted.c.team_id,
        p.player_id == counted.c.player_id,
        p.window == counted.c.window,
    )
    query = (
        select(p.team_id, p.window, p.player_id, p.agent, p.game_id, p.map)
        .join(counted, on)
        .where(counted.c.maps >= MIN_GAMES)
    )
    out: dict[Slice, Pools] = defaultdict(Pools)
    seen: set[tuple[str, str, str, str]] = set()
    for team, window, player, agent, game, m in conn.execute(query):
        first = (team, window, player, game) not in seen
        seen.add((team, window, player, game))
        for at in ("", m):
            if first:
                out[team, window, at].maps[player] += 1
            if agent is not None:
                out[team, window, at].agents[player][agent] += 1
    query = select(k.c.team_id, k.c.window, k.c.map, func.count()).group_by(
        k.c.team_id, k.c.window, k.c.map
    )
    for team, window, m, n in conn.execute(query):
        out[team, window, m].team_maps = n
        out[team, window, ""].team_maps += n
    return out


def build(
    conn: Connection, team: str, window: str, map_name: str | None = None
) -> PlayersOut | None:
    p = pools(conn).get((team, window, map_name or ""))
    if p is None:
        return None
    names = rows.handles(conn)
    players = [
        Player(
            name=names[player],
            maps=Rate(x=n, n=p.team_maps, unit=Unit.maps),
            agents=[
                AgentRate(agent=a, maps=Rate(x=k, n=n, unit=Unit.maps))
                for a, k in ranked(p.agents[player])
            ],
        )
        for player, n in p.maps.items()
        if player in names
    ]
    return PlayersOut(players=sorted(players, key=lambda x: (-x.maps.x, x.name))[:SHOWN])
