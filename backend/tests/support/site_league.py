# The made-up league of support/build_db.py with attackers on Lotus: Tango attacks rounds 1-2 and
# plants in round 2 of each kept map at the East site, at 50 s; Oscar attacks rounds 3-4 and plants
# in round 3 at the West site, at 30 s. A read is where 3 or more alive attackers stand at 20, 40
# and 60 s.

from typing import Any

from support import build_db
from support.build_db import OSCAR, TANGO
from val_scout.core.floor import GRID
from val_scout.core.minimaps import MINIMAPS

KEPT = ("g1", "g2", "g3")
EAST, WEST, SPAWN = (7, 16), (9, 1), (14, 11)  # (row, col) of Lotus's callouts


def at(row_col: tuple[int, int]) -> tuple[float, float]:
    row, col = row_col
    m = MINIMAPS["lotus"]
    u, v = (col + 0.5) / GRID, (row + 0.5) / GRID
    return (v - m.y_add) / m.y_mult, (u - m.x_add) / m.x_mult


def _stand(game: str, team: str, rnd: int, end: int, *, t: float, spots: list) -> list[dict]:
    return [
        {"game_id": game, "round": rnd, "t": t, "window_end": end, "team_id": team}
        | {"player_id": f"{team}-{i}", "alive": True, "x": at(s)[0], "y": at(s)[1]}
        for i, s in enumerate(spots)
    ]


def _plant(game: str, team: str, rnd: int, t: float, where: tuple[int, int]) -> dict:
    return {"game_id": game, "round": rnd, "t": t, "team_id": team} | dict(
        zip(("x", "y"), at(where), strict=True)
    )


def tables() -> dict[str, list[dict[str, Any]]]:
    rows = build_db.tables()
    rows["plants"] = []
    for g in KEPT:
        rows["plants"] += [_plant(g, TANGO, 2, 50.0, EAST), _plant(g, OSCAR, 3, 30.0, WEST)]
        rows["attacker_positions"] += [
            # Tango: 3 east at 20 s, 3 east at 40 s, and 3 east at 60 s, after its plant
            *_stand(g, TANGO, 2, 20, t=20.5, spots=[EAST, EAST, EAST, SPAWN, SPAWN]),
            *_stand(g, TANGO, 2, 40, t=41.0, spots=[EAST, EAST, EAST, EAST, WEST]),
            *_stand(g, TANGO, 2, 60, t=60.0, spots=[EAST] * 5),
            # no plant in round 1: no read
            *_stand(g, TANGO, 1, 20, t=20.5, spots=[EAST] * 5),
            # Oscar: a mixed 20 s, and a west majority taken at the plant's own second (30 s),
            # which is left out
            *_stand(g, OSCAR, 3, 20, t=20.0, spots=[WEST, WEST, EAST, SPAWN, SPAWN]),
            *_stand(g, OSCAR, 3, 40, t=30.0, spots=[WEST] * 5),
        ]
    return rows
