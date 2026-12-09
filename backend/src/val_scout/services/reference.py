# B10: the league-wide reference the export stores once: what the repeat test showed for each habit
# (docs/decisions.md, section 5, measured once on the whole data), the Operator across every
# team, and the outline label codes.

from collections import Counter
from typing import TYPE_CHECKING

from val_scout.core.evidence import Rate
from val_scout.core.rules import HISTORY_ONLY
from val_scout.core.windows import ALL
from val_scout.schemas.enums import HabitKey, OutlineLabel, Unit
from val_scout.schemas.reference import BuyLeague, HabitNote, ReferenceOut
from val_scout.services import operator

if TYPE_CHECKING:
    from sqlalchemy import Connection

# rank correlations of team values, earlier against later games; None: the test was not one
# (operator: a Brier skill; pistol: no gain over the league; comp: share of later games)
MAPS = 1983  # valid maps of the whole data
HABIT_NOTES = (
    HabitNote(
        key=HabitKey.pace,
        repeats=HabitKey.pace not in HISTORY_ONLY,
        maps=MAPS,
        teams=None,
        correlation_low=0.42,
        correlation_high=0.58,
    ),
    HabitNote(
        key=HabitKey.trade,
        repeats=HabitKey.trade not in HISTORY_ONLY,
        maps=MAPS,
        teams=139,
        correlation_low=0.48,
        correlation_high=0.48,
    ),
    HabitNote(
        key=HabitKey.operator,
        repeats=HabitKey.operator not in HISTORY_ONLY,
        maps=MAPS,
        teams=None,
        correlation_low=None,
        correlation_high=None,
    ),
    HabitNote(
        key=HabitKey.post_plant,
        repeats=HabitKey.post_plant not in HISTORY_ONLY,
        maps=MAPS,
        teams=None,
        correlation_low=0.43,
        correlation_high=0.43,
    ),
    HabitNote(
        key=HabitKey.spacing,
        repeats=HabitKey.spacing not in HISTORY_ONLY,
        maps=MAPS,
        teams=None,
        correlation_low=0.38,
        correlation_high=0.38,
    ),
    HabitNote(
        key=HabitKey.pistol,
        repeats=HabitKey.pistol not in HISTORY_ONLY,
        maps=MAPS,
        teams=None,
        correlation_low=None,
        correlation_high=None,
    ),
    HabitNote(
        key=HabitKey.comp,
        repeats=HabitKey.comp not in HISTORY_ONLY,
        maps=MAPS,
        teams=None,
        correlation_low=None,
        correlation_high=None,
    ),
)


# every team's kept rounds of the `all` window
def buy_league(conn: Connection) -> BuyLeague:
    total: Counter[str] = Counter()
    for (_, window), found in operator.held_rounds(conn).items():
        if window != ALL:
            continue
        for *_, n, held, won, held_won in found:
            total.update(n=n, held=held or 0, won=won or 0, held_won=held_won or 0)

    def rounds(x: int, n: int) -> Rate:
        return Rate(x=x, n=n, unit=Unit.rounds)

    return BuyLeague(
        held=rounds(total["held"], total["n"]),
        won_with=rounds(total["held_won"], total["held"]),
        won_without=rounds(total["won"] - total["held_won"], total["n"] - total["held"]),
    )


def build(conn: Connection) -> ReferenceOut:
    return ReferenceOut(
        habit_notes=list(HABIT_NOTES),
        buy_league=buy_league(conn),
        outline_labels=list(OutlineLabel),
    )
