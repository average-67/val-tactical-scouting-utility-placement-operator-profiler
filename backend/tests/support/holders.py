# The block of fields every Operator holder (agent or player) row carries, around a held count.

from typing import Any

from val_scout.core.evidence import Rate
from val_scout.schemas.enums import BuyKind, Unit
from val_scout.schemas.operator import BySide


def block(x: int, n: int, held: Rate | None = None) -> dict[str, Any]:
    def rounds(won: int, total: int) -> Rate:
        return Rate(x=won, n=total, unit=Unit.rounds)

    return {
        "held": held or rounds(x, n),
        "maps": Rate(x=2, n=3, unit=Unit.maps),
        "hold": BySide(attacker=rounds(0, 0), defender=rounds(0, 0)),
        "by_buy": {b: rounds(0, 0) for b in BuyKind},
        "won_with": rounds(0, x),
        "won_without": rounds(0, n - x),
        "opening_duels": rounds(0, 0),
    }
