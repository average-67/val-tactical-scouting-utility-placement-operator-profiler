# The opponent's attack casts near a team's counter spots, counted from the spot centres in
# centimetres at export (services/matchup.py); the centres are never stored.

import math
from collections import Counter, defaultdict
from typing import TYPE_CHECKING

from val_scout.core.evidence import Rate
from val_scout.core.floor import MIN_CELL
from val_scout.core.order import ranked
from val_scout.schemas.enums import Unit
from val_scout.schemas.matchup import NearCast

if TYPE_CHECKING:
    from val_scout.services.matchup import Point
    from val_scout.services.spots import Place

NEAR = 800.0  # cm: the opponent's casts this close to a spot are listed with its counter
NEAR_SHOWN = 3  # abilities listed per counter


# (team, opponent) -> per spot of the team, the opponent's attack casts near it on this map: each
# ability with `MIN_CELL` casts or more, so a count never points at one round
def near_casts(p: Place, spots: dict[str, list[Point]]) -> dict[tuple[str, str], list[list]]:
    attack = [
        (c.team_id, c.ability, c.x, c.y)
        for c in p.casts
        if c.side == "attacker" and c.x is not None and c.y is not None and c.ability is not None
    ]
    every = Counter((team, ability) for team, ability, _, _ in attack)
    # casts by square of `NEAR` cm: a spot looks only at the 9 squares around it
    squares = defaultdict(list)
    for cast in attack:
        squares[math.floor(cast[2] / NEAR), math.floor(cast[3] / NEAR)].append(cast)
    out: dict[tuple[str, str], list[list]] = {}
    for team, points in spots.items():
        for i, (x, y) in enumerate(points):
            sx, sy = math.floor(x / NEAR), math.floor(y / NEAR)
            counted = Counter(
                (other, ability)
                for dx in (-1, 0, 1)
                for dy in (-1, 0, 1)
                for other, ability, cx, cy in squares.get((sx + dx, sy + dy), [])
                if other != team and (cx - x) * (cx - x) + (cy - y) * (cy - y) < NEAR * NEAR
            )
            by_opponent: dict[str, dict[str, int]] = {}
            for (opponent, ability), n in counted.items():
                if n >= MIN_CELL:
                    by_opponent.setdefault(opponent, {})[ability] = n
            for opponent, c in by_opponent.items():
                rows = out.setdefault((team, opponent), [[] for _ in points])
                rows[i] = [
                    NearCast(ability=a, count=Rate(x=n, n=every[opponent, a], unit=Unit.casts))
                    for a, n in ranked(c, NEAR_SHOWN)
                ]
    return out
