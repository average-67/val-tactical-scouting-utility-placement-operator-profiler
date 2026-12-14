# The opponent's attack casts near a team's counter spots, counted from the spot centres in
# centimetres at export (services/matchup.py); the centres are never stored.

import math
from collections import Counter, defaultdict
from typing import TYPE_CHECKING

from val_scout.core.evidence import Rate
from val_scout.core.floor import MIN_CELL, MIN_GAMES
from val_scout.schemas.enums import Unit
from val_scout.schemas.matchup import NearCast

if TYPE_CHECKING:
    from val_scout.core.points import Point
    from val_scout.services.spots.build import Place

type CastLocation = tuple[str, str, str, float, float]

NEAR = 800.0  # cm: the opponent's casts this close to a spot are listed with its counter
NEAR_SHOWN = 3  # abilities listed per counter


def _nearby(
    squares: dict[tuple[int, int], list[CastLocation]], team: str, point: Point
) -> list[tuple[str, str, str]]:
    x, y = point
    sx, sy = math.floor(x / NEAR), math.floor(y / NEAR)
    found = []
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            for other, ability, game, cx, cy in squares.get((sx + dx, sy + dy), []):
                if other != team and (cx - x) ** 2 + (cy - y) ** 2 < NEAR * NEAR:
                    found.append((other, ability, game))
    return found


# the abilities to clear a spot with: the highest share of the opponent's casts of the ability that
# fall near it (x/n), then the most casts, then by name
def _clear_with(
    counts: dict[str, int], opponent: str, every: Counter[tuple[str, str]]
) -> list[tuple[str, int]]:
    by_rate = sorted(counts.items(), key=lambda p: (-p[1] / every[opponent, p[0]], -p[1], p[0]))
    return by_rate[:NEAR_SHOWN]


# Require `MIN_CELL` casts per ability so a count never points at one round.
def near_casts(p: Place, spots: dict[str, list[Point]]) -> dict[tuple[str, str], list[list]]:
    attack = [
        (c.team_id, c.ability, c.game_id, c.x, c.y)
        for c in p.casts
        if c.side == "attacker" and c.x is not None and c.y is not None and c.ability is not None
    ]
    every = Counter((team, ability) for team, ability, *_ in attack)
    # casts by square of `NEAR` cm: a spot looks only at the 9 squares around it
    squares: dict[tuple[int, int], list[CastLocation]] = defaultdict(list)
    for cast in attack:
        squares[math.floor(cast[3] / NEAR), math.floor(cast[4] / NEAR)].append(cast)
    out: dict[tuple[str, str], list[list]] = {}
    for team, points in spots.items():
        for i, point in enumerate(points):
            nearby = _nearby(squares, team, point)
            counted = Counter((other, ability) for other, ability, _ in nearby)
            support: dict[tuple[str, str], set[str]] = defaultdict(set)
            for other, ability, game in nearby:
                support[other, ability].add(game)
            by_opponent: dict[str, dict[str, int]] = {}
            for (opponent, ability), n in counted.items():
                if n >= MIN_CELL and len(support[opponent, ability]) >= MIN_GAMES:
                    by_opponent.setdefault(opponent, {})[ability] = n
            for opponent, c in by_opponent.items():
                rows = out.setdefault((team, opponent), [[] for _ in points])
                rows[i] = [
                    NearCast(ability=a, count=Rate(x=n, n=every[opponent, a], unit=Unit.casts))
                    for a, n in _clear_with(c, opponent, every)
                ]
    return out
