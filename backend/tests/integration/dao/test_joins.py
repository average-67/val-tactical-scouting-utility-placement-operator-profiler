from typing import TYPE_CHECKING

from sqlalchemy import select

from support import build_db
from val_scout.dao.build_reads.joins import first_kills

if TYPE_CHECKING:
    from pathlib import Path


def _kill(rnd: int, t: float, killer: str, victim: str, teams: str = "AB") -> dict:
    return {
        "game_id": "g1",
        "round": rnd,
        "t": t,
        "killer_id": killer,
        "killer_team": teams[0],
        "victim_id": victim,
        "victim_team": teams[1],
    }


def test_a_round_opens_with_its_first_enemy_kill(tmp_path: Path) -> None:
    found = build_db.tables()
    found["kills"] = [
        _kill(1, -2.0, "early", "x"),  # in the buy phase
        _kill(1, 3.0, "mate", "x", "AA"),  # a team kill
        _kill(1, 8.0, "opener", "x"),
        _kill(1, 9.0, "later", "x"),
        _kill(2, 5.0, "b", "x"),  # equal times: the first player id
        _kill(2, 5.0, "a", "y", "BA"),
    ]
    engine = build_db.write(tmp_path / "kills.duckdb", found)
    with engine.connect() as conn:
        first = first_kills()
        got = conn.execute(select(first.c.round, first.c.killer_id).order_by(first.c.round)).all()
    engine.dispose()
    assert [tuple(r) for r in got] == [(1, "opener"), (2, "a")]
