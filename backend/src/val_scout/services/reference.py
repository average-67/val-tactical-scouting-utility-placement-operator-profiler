from collections import Counter
from typing import TYPE_CHECKING

from val_scout.core.evidence import Rate
from val_scout.core.windows import ALL
from val_scout.schemas.enums import OutlineLabel, Unit
from val_scout.schemas.reference import BuyLeague, ReferenceOut
from val_scout.services import operator

if TYPE_CHECKING:
    from sqlalchemy import Connection

    from val_scout.schemas.reference import Evaluation


def buy_league(conn: Connection) -> BuyLeague:
    total: Counter[str] = Counter()
    for (_, window), found in operator.held_rounds(conn).items():
        if window != ALL:
            continue
        for *_, n, held, won, held_won in found:
            total.update(n=n, held=held or 0, won=won or 0, held_won=held_won or 0)

    def rounds(x: int, sample_size: int) -> Rate:
        return Rate(x=x, n=sample_size, unit=Unit.rounds)

    return BuyLeague(
        held=rounds(total["held"], total["n"]),
        won_with=rounds(total["held_won"], total["held"]),
        won_without=rounds(total["won"] - total["held_won"], total["n"] - total["held"]),
    )


# The habit notes come from `val-scout evaluate` (export/evaluation.py), cached beside the build.
def build(conn: Connection, evaluation: Evaluation) -> ReferenceOut:
    return ReferenceOut(
        habit_notes=evaluation.habit_notes,
        buy_league=buy_league(conn),
        outline_labels=list(OutlineLabel),
    )
