# A loadout row of a round that has no team round (the feed lost it) is not a round the team held
# an Operator in: the agent counts stay within the rounds held.

from typing import TYPE_CHECKING

from support import build_db
from support.build_db import TANGO
from val_scout.services import operator, players, rows

if TYPE_CHECKING:
    from pathlib import Path


def test_agent_rounds_never_exceed_the_rounds_held(tmp_path: Path) -> None:
    tables = build_db.tables()
    tables["loadouts"] += [
        {"game_id": g, "round": r, "player_id": "p1", "team_id": TANGO, "agent": "jett"}
        | {"side": "attacker", "sniper": "operator"}
        for g in ("g1", "g2", "g3")
        for r in (9, 10)
    ]
    engine = build_db.write(tmp_path / "build.duckdb", tables)
    try:
        with engine.connect() as c:
            out = operator.build(c, TANGO, "all")
    finally:
        engine.dispose()
        for read in (operator.holder_agents, operator.held_rounds, operator.holders, rows.kept):
            read.cache_clear()
        players.pools.cache_clear()
    assert out is not None
    held = out.won_with.n
    assert out.by_agent
    assert all(a.held.x <= held for a in out.by_agent)
