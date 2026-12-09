# B1: the team's players and their agent pools in one window. A player counts only in the kept
# units (team x map x event) where they played `MIN_GAMES` maps (export/keep.py `kept_players`).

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

if TYPE_CHECKING:
    from sqlalchemy import Connection

SHOWN = 7  # players listed, most maps first


class Pools:
    def __init__(self) -> None:
        self.maps: Counter[str] = Counter()  # player -> maps
        self.agents: dict[str, Counter[str]] = defaultdict(Counter)  # player -> agent -> maps
        self.team_maps = 0


# every team's player pools by window
@cache
def pools(conn: Connection) -> dict[tuple[str, str], Pools]:
    u, lo = rows.units(), loadouts.c
    played = (
        select(lo.game_id, lo.team_id, lo.player_id, lo.agent, u.c.map, u.c.event)
        .distinct()
        .join_from(loadouts, u, and_(lo.game_id == u.c.game_id, lo.team_id == u.c.team_id))
        .subquery()
    )
    p = played.c
    maps = func.count(func.distinct(p.game_id)).over(
        partition_by=(p.team_id, p.map, p.event, p.player_id)
    )
    counted = select(p.game_id, p.team_id, p.player_id, p.agent, maps.label("maps")).subquery()
    k = rows.kept()
    on = and_(counted.c.game_id == k.c.game_id, counted.c.team_id == k.c.team_id)
    query = (
        select(k.c.team_id, k.c.window, counted.c.player_id, counted.c.agent, counted.c.game_id)
        .join_from(counted, k, on)
        .where(counted.c.maps >= MIN_GAMES)
    )
    out: dict[tuple[str, str], Pools] = defaultdict(Pools)
    seen: set[tuple[str, str, str, str]] = set()
    for team, window, player, agent, game in conn.execute(query):
        if (team, window, player, game) not in seen:
            seen.add((team, window, player, game))
            out[team, window].maps[player] += 1
        if agent is not None:
            out[team, window].agents[player][agent] += 1
    query = select(k.c.team_id, k.c.window, func.count()).group_by(k.c.team_id, k.c.window)
    for team, window, n in conn.execute(query):
        out[team, window].team_maps = n
    return out


def build(conn: Connection, team: str, window: str) -> PlayersOut | None:
    p = pools(conn).get((team, window))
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
