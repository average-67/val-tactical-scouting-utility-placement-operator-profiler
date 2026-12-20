from val_scout.core.evidence import Share
from val_scout.schemas.enums import BuyKind, HabitKey, Side
from val_scout.schemas.habits import Bonus, Habit, HabitsOut, Macro
from val_scout.services import cuts, habits
from val_scout.services.cuts import RowCut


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


def test_seen_most_ranks_the_biggest_share_first_and_leaves_out_empty_counts() -> None:
    got = habits.seen_most(found(), None, None)
    assert [(r.label, r.count, r.total) for r in got] == [
        ("Full buy after a won pistol", 9, 10),
        ("First kill before 20 s on attack", 5, 10),
        ("Plant before 40 s on attack", 3, 10),
    ]


def test_seen_most_keeps_six_and_breaks_ties_by_total_then_label() -> None:
    out = found().model_copy(
        update={"habits": [pace(Side.attacker, 4 * n, 8 * n) for n in (1, 2, 3, 4)]}
    )
    got = habits.seen_most(out, None, None)
    assert len(got) == 6
    assert [r.total for r in got[1:5]] == [32, 24, 16, 8]  # equal shares: the larger total first


def test_a_side_or_comp_cut_drops_bonus_and_keeps_the_macro_on_attack_only() -> None:
    assert cuts.habits(found(), RowCut(side=Side.defender)).macro is None
    assert cuts.habits(found(), RowCut(side=Side.attacker)).macro is not None
    assert cuts.habits(found(), RowCut(side=Side.attacker)).bonus is None
    assert cuts.habits(found(), RowCut(comp="a b")).macro is None


def test_seen_most_leaves_out_a_row_under_eight() -> None:
    out = found().model_copy(update={"habits": [pace(Side.attacker, 7, 7)]})
    assert all(r.total >= 8 for r in habits.seen_most(out, None, None))
