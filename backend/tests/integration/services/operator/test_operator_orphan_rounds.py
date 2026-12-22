# A loadout row of a round that has no team round (the feed lost it) is not a round the team held
# an Operator in: the agent counts stay within the rounds held.

from typing import TYPE_CHECKING

from support import build_db
from support.build_db import TANGO
from val_scout.dao import run_cache
from val_scout.services.operator import holds as operator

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
        run_cache.clear()
    assert out is not None
    held = out.won_with.total
    assert out.by_agent
    assert all(a.held.count <= held for a in out.by_agent)


def test_an_agent_who_only_holds_in_an_unknown_round_is_left_out(tmp_path: Path) -> None:
    tables = build_db.tables()
    tables["loadouts"].append(
        {"game_id": "g1", "round": 9, "player_id": "p1", "team_id": TANGO, "agent": "chamber"}
        | {"side": "attacker", "sniper": "operator"}
    )
    engine = build_db.write(tmp_path / "build.duckdb", tables)
    try:
        with engine.connect() as c:
            out = operator.build(c, TANGO, "all")
    finally:
        engine.dispose()
        run_cache.clear()
    assert out is not None
    assert "chamber" not in {h.agent for h in out.last_holder}
