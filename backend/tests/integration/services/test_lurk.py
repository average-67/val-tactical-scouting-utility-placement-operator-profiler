from typing import TYPE_CHECKING

from support import build_db
from support.build_db import TANGO
from support.site_league import EAST, SPAWN, at
from val_scout.core import callouts
from val_scout.core.floor import GRID
from val_scout.services import players

if TYPE_CHECKING:
    from pathlib import Path


def _stand(game: str, rnd: int, end: int, spots: dict[str, tuple[int, int]]) -> list[dict]:
    return [
        {"game_id": game, "round": rnd, "t": end + 0.5, "window_end": end, "team_id": TANGO}
        | {"player_id": p, "alive": True, "x": at(s)[0], "y": at(s)[1]}
        for p, s in spots.items()
    ]


crowd = {"p2": EAST, "p3": EAST, "x1": EAST, "x2": EAST}


def test_a_player_far_from_the_others_lurks(tmp_path: Path) -> None:
    rows = build_db.tables()
    rows["attacker_positions"] = [
        # g1 round 1: Ace is 7.9 km out at 20 s and again at 40 s: one lurked round
        *_stand("g1", 1, 20, {"p1": SPAWN, **crowd}),
        *_stand("g1", 1, 40, {"p1": SPAWN, **crowd}),
        # g1 round 2: together; g2 round 1: only three alive, no sample
        *_stand("g1", 2, 20, {"p1": EAST, **crowd}),
        *_stand("g2", 1, 20, {"p1": SPAWN, "p2": EAST, "p3": EAST}),
    ]
    engine = build_db.write(tmp_path / "build.duckdb", rows)
    try:
        with engine.connect() as conn:
            out = players.build(conn, TANGO, "all")
            lotus = players.build(conn, TANGO, "all", "lotus")
    finally:
        engine.dispose()
    assert out is not None
    assert lotus is not None
    ace, bee = out.players[0], out.players[1]
    assert ace.lurks is not None
    assert (ace.lurks.rounds.count, ace.lurks.rounds.total) == (1, 2)
    assert (ace.lurks.map, ace.lurks.callout is not None) == ("lotus", True)
    assert ace.lurks.callout == callouts.near("lotus", _cell_of_spawn())
    # a quarter of the way out is not far: Bee stood with the crowd except for Ace
    assert bee.lurks is not None
    assert (bee.lurks.rounds.count, bee.lurks.rounds.total) == (0, 2)
    assert bee.lurks.callout is None
    assert lotus.players[0].lurks == ace.lurks


def _cell_of_spawn() -> int:
    return SPAWN[0] * GRID + SPAWN[1]
