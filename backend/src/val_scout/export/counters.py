# The catalog and map tables of the app database: the team list with its records, and each map's
# outline over the kept games (cells with `MIN_CELL` samples, labels snapped to 500 cm cells).

from collections import defaultdict
from typing import TYPE_CHECKING

from sqlalchemy import select

from val_scout.core.floor import MIN_CELL, one_game, snap
from val_scout.dao.build_schema import games
from val_scout.export import keep
from val_scout.services import maps
from val_scout.services.common import league, tag

if TYPE_CHECKING:
    from sqlalchemy import Connection


def _latest_first[T: tuple](found: list[T], at: int, key: int) -> list[T]:
    # newest first, a row without a time last; ties by `key`
    by_key = sorted(found, key=lambda r: r[key])
    timed = sorted((r for r in by_key if r[at] is not None), key=lambda r: r[at], reverse=True)
    return [*timed, *(r for r in by_key if r[at] is None)]


# catalog_teams rows, by team: its kept maps and wins, the series it has a kept map in, its name
# in its latest game and the league of its latest series
def teams(conn: Connection) -> list[tuple]:
    played = defaultdict(list)
    for g in _latest_first(keep.team_games(conn), at=4, key=1):
        played[g.team].append(g)
    series = defaultdict(list)
    for team, *rest in _latest_first(keep.team_series(conn), at=1, key=2):
        series[team].append(rest)
    out = []
    for team, found in sorted(played.items()):
        mine = series[team]
        n, won = len(mine), sum(1 for _, _, w, _ in mine if w)
        # a record over one series is that series' result: hidden, 0 of 0
        hidden = one_game(n)
        n, won = (0, 0) if hidden else (n, won)
        name = found[0].name
        wins = sum(1 for g in found if g.won)
        out.append((team, name, tag(name), league(mine[0][3]), len(found), wins, n, won, hidden))
    return out


# outline and labels rows of every map: cells and labels with `MIN_CELL` samples, each with the kept
# maps played on it
def outlines(conn: Connection) -> tuple[list[tuple], list[tuple]]:
    played: dict[str, set[str]] = defaultdict(set)
    for k in keep.windows(conn):
        played[k.map].add(k.game)
    cells, labels = [], []
    # read whole first: the outline queries below would end a streamed result on this connection
    names = conn.execute(select(games.c.map).distinct().order_by(games.c.map)).scalars().all()
    for name in names:
        o, n_maps = maps.outline(conn, name), len(played[name])
        box = (o.x0, o.x1, o.y0, o.y1)
        cells += [(name, i, j, n, n_maps, o.bins, *box) for i, j, n in o.cells if n >= MIN_CELL]
        labels += [
            (name, lb.label.value, snap(lb.x), snap(lb.y), lb.n, n_maps)
            for lb in o.labels
            if lb.n >= MIN_CELL
        ]
    return cells, labels
