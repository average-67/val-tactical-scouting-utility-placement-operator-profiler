# B4: the team's record and map pool in one window, with the sample behind them.

from collections import defaultdict
from dataclasses import dataclass, field
from functools import cache
from typing import TYPE_CHECKING

from sqlalchemy import Integer, and_, cast, distinct, func, select

from val_scout.core.evidence import Rate
from val_scout.core.floor import keep_group
from val_scout.dao.build_schema import series_team, team_round
from val_scout.schemas.enums import Unit
from val_scout.schemas.overview import MapRecord, OverviewOut
from val_scout.services import rows

if TYPE_CHECKING:
    from sqlalchemy import Connection


@dataclass
class Record:
    maps: dict[str, tuple[int, int]] = field(default_factory=dict)  # map -> (won, played)
    rounds: dict[str, tuple[int, int]] = field(default_factory=dict)  # map -> (won, played)
    series: tuple[int, int] = (0, 0)  # (won, played)


def _pair(won_played: list) -> tuple[int, int]:
    return int(won_played[0] or 0), int(won_played[1])


# every team's record by window
@cache
def records(conn: Connection) -> dict[tuple[str, str], Record]:
    out: dict[tuple[str, str], Record] = defaultdict(Record)
    k = rows.kept()
    keys = (k.c.team_id, k.c.window, k.c.map)
    query = select(*keys, func.sum(cast(k.c.won, Integer)), func.count()).group_by(*keys)
    for team, window, m, *won_played in conn.execute(query):
        out[team, window].maps[m] = _pair(won_played)
    tr = team_round.c
    on = and_(tr.game_id == k.c.game_id, tr.team_id == k.c.team_id)
    query = (
        select(*keys, func.sum(cast(tr.won, Integer)), func.count())
        .join_from(team_round, k, on)
        .group_by(*keys)
    )
    for team, window, m, *won_played in conn.execute(query):
        out[team, window].rounds[m] = _pair(won_played)
    st = series_team.c
    on = and_(st.series_id == k.c.series_id, st.team_id == k.c.team_id)
    series_won = func.count(distinct(st.series_id)).filter(st.won)
    query = (
        select(k.c.team_id, k.c.window, series_won, func.count(distinct(st.series_id)))
        .join_from(series_team, k, on)
        .group_by(k.c.team_id, k.c.window)
    )
    for team, window, x, n in conn.execute(query):
        out[team, window].series = (x, n)
    return out


def _rate(won_played: tuple[int, int], unit: Unit) -> Rate:
    return Rate(x=won_played[0], n=won_played[1], unit=unit)


def build(conn: Connection, team: str, window: str) -> OverviewOut | None:
    r = records(conn).get((team, window))
    if r is None:
        return None
    pool = sorted(r.maps, key=lambda m: (-r.maps[m][1], m))
    x, n = r.series
    return OverviewOut(
        # a series record over one series is that series: hidden
        record=(
            Rate(x=x, n=n, unit=Unit.series)
            if keep_group(n)
            else Rate(x=0, n=0, unit=Unit.series, hidden=True)
            if n
            else None
        ),
        maps=[
            MapRecord(
                map=m,
                maps=_rate(r.maps[m], Unit.maps),
                rounds=_rate(r.rounds.get(m, (0, 0)), Unit.rounds),
            )
            for m in pool
        ],
        rounds=sum(n for _, n in r.rounds.values()),
        maps_played=sum(n for _, n in r.maps.values()),
    )
