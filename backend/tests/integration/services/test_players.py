from typing import TYPE_CHECKING

from support.build_db import TANGO
from val_scout.schemas.enums import Unit
from val_scout.services import players

if TYPE_CHECKING:
    from sqlalchemy import Connection


def test_players_count_only_kept_maps_of_two_or_more(league: Connection) -> None:
    out = players.build(league, TANGO, "all")
    assert out is not None
    # Cid played one map of the unit; the Ascent map is a unit of one: neither counts
    assert [(p.name, p.maps.x, p.maps.n) for p in out.players] == [("Ace", 3, 3), ("Bee", 3, 3)]
    bee = out.players[1]
    assert [(a.agent, a.maps.x, a.maps.n) for a in bee.agents] == [("omen", 2, 3), ("sova", 1, 3)]
    assert all(a.maps.unit == Unit.maps for p in out.players for a in p.agents)


def test_players_of_an_event_window(league: Connection) -> None:
    assert players.build(league, TANGO, "cup-2025") == players.build(league, TANGO, "all")
    assert players.build(league, TANGO, "2024") is None
