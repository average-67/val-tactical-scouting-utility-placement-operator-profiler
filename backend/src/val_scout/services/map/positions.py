from collections import Counter
from typing import TYPE_CHECKING

from val_scout.core.map.floor import cell_at, inside
from val_scout.core.rules import SIDES, TIME_WINDOWS, window_at
from val_scout.dao.reads.events import STEP_SECONDS, stays
from val_scout.dao.reads.games import seats
from val_scout.schemas.map.maps import MapLayer, PositionsOut
from val_scout.services.map.layers import layer
from val_scout.services.matches.slices import detail_games, lineup

if TYPE_CHECKING:
    from val_scout.dao.store import Store
    from val_scout.schemas.enums import Gun
    from val_scout.services.matches.slices import Slice

COLUMNS = ["cell", "side", "window", "player", "agent", "count"]
WINDOWS = [f"{start}-{end}" for start, end in TIME_WINDOWS]

type Key = tuple[int, str, int, str, str]


def _seconds(store: Store, s: Slice, gun: Gun | None) -> Counter[Key]:
    handles, games = lineup(store, s), [g.game for g in detail_games(store, s)]
    agents = {
        (g, x.player): x.agent or "" for g in games for x in seats(store).get((g, s.team), ())
    }
    out: Counter[Key] = Counter()
    for stay in stays(store, games, s.team, gun):
        player = handles.get(stay.player)
        if player is None:
            continue
        agent = agents.get((stay.game, stay.player), "")
        for second, u, v in stay.places():
            if inside(u, v):
                key = cell_at(u, v), stay.side, window_at(second), player, agent
                out[key] += STEP_SECONDS
    return out


def build(store: Store, s: Slice, gun: Gun | None = None) -> PositionsOut:
    found = _seconds(store, s, gun)
    players = sorted({player for *_, player, _ in found})
    agents = sorted({agent for *_, agent in found})
    rows = [
        [cell, SIDES.index(side), window, players.index(player), agents.index(agent), n]
        for (cell, side, window, player, agent), n in found.items()
    ]
    names = {"window": WINDOWS, "player": players, "agent": agents}
    return PositionsOut(layer=MapLayer(**layer(s.map or "", COLUMNS, rows, **names)))
