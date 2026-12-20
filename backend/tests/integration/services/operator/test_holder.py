from typing import TYPE_CHECKING

from support.build_db import TANGO
from val_scout.services.operator import holds as operator

if TYPE_CHECKING:
    from sqlalchemy import Connection


def test_last_holder_is_the_player_on_each_agent_the_last_time(league: Connection) -> None:
    out = operator.build(league, TANGO, "all")
    assert out is not None
    # Ace holds it on Jett in g1-g4 (g4 is the latest map); Bee on Omen in g1-g2, on Sova in g3
    got = [(h.agent, h.player, h.maps.count, h.last_map_holder) for h in out.last_holder]
    assert got == [("jett", "Ace", 4, True), ("omen", "Bee", 2, False), ("sova", "Bee", 1, False)]
    lotus = operator.build(league, TANGO, "all", "lotus")
    assert lotus is not None
    assert [(h.agent, h.last_map_holder) for h in lotus.last_holder] == [
        ("jett", True),
        ("omen", False),
        ("sova", True),
    ]
