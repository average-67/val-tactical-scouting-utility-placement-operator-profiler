from collections import Counter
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


def test_holder_agents_are_the_leagues_holder_rounds_per_lineup_map(league: Connection) -> None:
    out = operator.build(league, TANGO, "all")
    assert out is not None
    # only Tango's maps have a holder; Yoru (Cid, g3) is in a lineup but never holds it
    got = [(r.agent, r.rounds, r.maps) for r in out.holder_agents]
    assert got == [("jett", 4, 4), ("omen", 2, 2), ("sova", 1, 1), ("yoru", 0, 1)]


def test_the_agents_rank_by_rounds_per_map_not_by_rounds() -> None:
    ranked = operator._rank_agents(  # noqa: SLF001
        Counter({"rounds:a": 9, "maps:a": 10, "rounds:b": 3, "maps:b": 3, "rounds:c": 0})
    )
    assert [r.agent for r in ranked] == ["b", "a", "c"]
