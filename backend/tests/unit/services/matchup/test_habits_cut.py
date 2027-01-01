from val_scout.core.numbers.evidence import Share
from val_scout.schemas.enums import BuyKind, HabitKey, Side
from val_scout.schemas.rounds.habits import Bonus, Habit, HabitsOut, Macro
from val_scout.services.matchup import cuts
from val_scout.services.matchup.cuts import RowCut


def share(count: int, total: int) -> Share:
    return Share(count=count, total=total)


def pace(side: Side, count: int, total: int) -> Habit:
    return Habit(key=HabitKey.pace, side=side, rate=share(count, total), league=None, comp=None)


def found() -> HabitsOut:
    kinds = {k: share(1, 10) for k in (BuyKind.eco, BuyKind.half, BuyKind.full)}
    return HabitsOut(
        habits=[pace(Side.attacker, 5, 10), pace(Side.defender, 0, 0)],
        bonus=Bonus(
            buys=kinds | {BuyKind.full: share(9, 10)},
            won=share(5, 10),
            league_buys=kinds,
            league_won=share(1, 2),
        ),
        macro=Macro(first_kill_before_20=share(5, 10), plant_before_40=share(3, 10)),
    )


def test_a_side_cut_drops_bonus_and_keeps_the_macro_on_attack_only() -> None:
    assert cuts.habits(found(), RowCut(side=Side.defender)).macro is None
    assert cuts.habits(found(), RowCut(side=Side.attacker)).macro is not None
    assert cuts.habits(found(), RowCut(side=Side.attacker)).bonus is None
