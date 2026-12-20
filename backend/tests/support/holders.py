# The block of fields every Operator holder (agent or player) row carries, around a held count.

from typing import Any

from val_scout.core.evidence import Share
from val_scout.schemas.enums import BuyKind
from val_scout.schemas.operator import BySide


def block(x: int, n: int, held: Share | None = None) -> dict[str, Any]:
    def rounds(won: int, total: int) -> Share:
        return Share(count=won, total=total)

    return {
        "held": held or rounds(x, n),
        "maps": Share(count=2, total=3),
        "hold": BySide(attacker=rounds(0, 0), defender=rounds(0, 0)),
        "by_buy": {b: rounds(0, 0) for b in BuyKind},
        "won_with": rounds(0, x),
        "won_without": rounds(0, n - x),
        "opening_duels": rounds(0, 0),
    }
