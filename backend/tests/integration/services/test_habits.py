from typing import TYPE_CHECKING

from support.build_db import OSCAR, TANGO
from val_scout.schemas.enums import BuyKind, HabitKey
from val_scout.services import habits

if TYPE_CHECKING:
    from sqlalchemy import Connection


def _values(out: habits.HabitsOut) -> dict[tuple[str, str | None], tuple[int, ...]]:
    return {(h.key.value, h.side): (h.rate.count, h.rate.total, *_league(h)) for h in out.habits}


def _league(h: habits.Habit) -> tuple[int, ...]:
    return (h.league.count, h.league.total) if h.league else ()


def test_habits_against_the_other_teams(league: Connection) -> None:
    out = habits.build(league, TANGO, "all")
    got = _values(out)
    # four maps, the Ascent map among them
    assert got["pace", "attacker"] == (4, 8, 4, 4)  # Tango's rounds 1-2 vs Oscar's attack (3)
    assert got["pace", "defender"] == (4, 4, 4, 8)
    assert got["trade", "attacker"] == (4, 8, 0, 4)
    assert got["trade", "defender"] == (0, 0, 0, 4)
    assert got["post_plant", "attacker"] == (0, 4, 0, 0)
    assert got["spacing", "attacker"] == (4, 16, 0, 0)
    assert got["pistol", None] == (4, 4, 0, 4)
    assert got["light_buy", None][:2] == (0, 0)  # a record: no league figure
    assert len(got["light_buy", None]) == 2
    assert HabitKey.comp not in {h.key for h in out.habits}


def test_the_comp_habit_comes_with_a_map(league: Connection) -> None:
    out = habits.build(league, TANGO, "cup-2025", "lotus")
    comp = next(h for h in out.habits if h.key == HabitKey.comp)
    assert comp.league is not None
    assert (comp.rate.count, comp.rate.total, comp.league.count, comp.league.total) == (2, 3, 3, 3)
    assert comp.comp == ["astra", "jett", "omen", "sova", "viper"]
    assert _values(out) == _values(habits.build(league, TANGO, "all", "lotus"))


def test_habits_lead_with_the_one_furthest_from_the_league(league: Connection) -> None:
    out = habits.build(league, TANGO, "cup-2025", "lotus")
    gaps = [habits.gap(h) for h in out.habits]
    assert gaps == sorted(gaps, reverse=True)
    assert len(set(gaps)) > 1  # an order, not a tie


def test_the_operator_and_early_cast_habits_are_not_served(league: Connection) -> None:
    out = habits.build(league, TANGO, "all")
    assert {h.key for h in out.habits}.isdisjoint({HabitKey.operator_gun_buys, HabitKey.utility_5})


def test_the_round_after_a_won_pistol_and_the_attack_macro_line(league: Connection) -> None:
    out = habits.build(league, TANGO, "all")
    assert out.bonus is not None
    # Tango won the pistol on all four maps, then bought full and lost round 2
    assert {k: (r.count, r.total) for k, r in out.bonus.buys.items()} == {
        BuyKind.eco: (0, 4),
        BuyKind.half: (0, 4),
        BuyKind.full: (4, 4),
    }
    assert (out.bonus.won.count, out.bonus.won.total) == (0, 4)
    assert out.bonus.league_won.total == 0  # Oscar lost every pistol
    assert out.macro is not None
    assert (out.macro.first_kill_before_20.count, out.macro.first_kill_before_20.total) == (4, 8)
    assert (out.macro.plant_before_40.count, out.macro.plant_before_40.total) == (4, 8)
    oscar = habits.build(league, OSCAR, "all").bonus
    assert oscar is not None
    assert oscar.won.total == 0
    assert oscar.league_won.total == 4  # the league is Tango, who won them all
