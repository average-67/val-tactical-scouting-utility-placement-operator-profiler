from collections import Counter
from typing import TYPE_CHECKING

import pytest

from support.build_db import TANGO
from val_scout.core.evidence import Evidence, Rate
from val_scout.core.rules import SHRINK, UTILITY_KEYS
from val_scout.schemas.enums import HabitKey, Side, Strength, Unit
from val_scout.services import habits

if TYPE_CHECKING:
    from sqlalchemy import Connection


def _values(out: habits.HabitsOut) -> dict[tuple[str, str | None], tuple[int, ...]]:
    return {(h.key.value, h.side): (h.rate.x, h.rate.n, h.league.x, h.league.n) for h in out.habits}


def test_habits_against_the_other_teams(league: Connection) -> None:
    out = habits.build(league, TANGO, "all")
    got = _values(out)
    # four maps, the Ascent map among them
    assert got["pace", "attacker"] == (4, 8, 4, 4)  # Tango's rounds 1-2 vs Oscar's attack (3)
    assert got["pace", "defender"] == (4, 4, 4, 8)
    assert got["trade", "attacker"] == (4, 8, 0, 4)
    assert got["trade", "defender"] == (0, 0, 0, 4)
    assert got["operator_gun_buys", "attacker"] == (4, 4, 0, 8)
    assert got["operator_gun_buys", "defender"] == (4, 8, 0, 4)
    assert got["post_plant", "attacker"] == (0, 4, 0, 0)
    assert got["spacing", "attacker"] == (4, 16, 0, 0)
    assert got["pistol", None] == (4, 4, 0, 4)
    assert [(h.evidence, h.test) for h in out.habits if h.key == HabitKey.pistol] == [
        (Evidence.history, "habit.pistol")
    ]
    assert HabitKey.comp not in {h.key for h in out.habits}


def test_the_comp_habit_comes_with_a_map(league: Connection) -> None:
    out = habits.build(league, TANGO, "cup-2025", "lotus")
    comp = next(h for h in out.habits if h.key == HabitKey.comp)
    assert (comp.rate.x, comp.rate.n, comp.league.x, comp.league.n) == (2, 3, 3, 3)
    assert comp.comp == ["astra", "jett", "omen", "sova", "viper"]
    assert _values(out) == _values(habits.build(league, TANGO, "all", "lotus"))


def test_seen_counts_the_maps_where_the_habit_happened(league: Connection) -> None:
    out = habits.build(league, TANGO, "all")
    seen = {
        (h.key.value, h.side.value if h.side else None): (h.seen.x, h.seen.n, h.seen.unit.value)
        for h in out.habits
    }
    assert seen["pace", "attacker"] == (4, 4, "maps")  # 4 maps, a first kill in each
    assert seen["post_plant", "attacker"] == (0, 4, "maps")  # planted in each, none won
    assert seen["trade", "defender"] == (0, 0, "maps")  # no deaths: no map with a sample
    assert seen["pistol", None] == (4, 4, "maps")  # the two sides of a map count once
    assert all(h.seen.x <= h.seen.n for h in out.habits)


def test_seen_counts_one_map_like_any_other() -> None:
    mine = Counter({(HabitKey.pace, "seen_x"): 1, (HabitKey.pace, "seen_n"): 1})
    assert habits.seen_of(mine, HabitKey.pace) == Rate(x=1, n=1, unit=Unit.maps)
    assert habits.seen_of(Counter(), HabitKey.pace) == Rate(x=0, n=0, unit=Unit.maps)  # no maps


# the team's rate shrunk towards the league's on the same map: (x + k * league) / (n + k); the raw
# rate stays x/n
def test_the_shrunk_rate_pulls_the_team_towards_the_league(league: Connection) -> None:
    out = habits.build(league, TANGO, "all")
    pace = next(h for h in out.habits if (h.key, h.side) == (HabitKey.pace, Side.attacker))
    k = SHRINK[HabitKey.pace, Side.attacker]
    assert pace.shrunk == pytest.approx((4 + k * 3 / 3) / (8 + k), abs=1e-3)
    assert (pace.rate.x, pace.rate.n) == (4, 8)
    with_map = habits.build(league, TANGO, "cup-2025", "lotus")
    assert next(h for h in with_map.habits if h.key == HabitKey.comp).shrunk is None


def test_habits_lead_with_the_one_furthest_from_the_league(league: Connection) -> None:
    out = habits.build(league, TANGO, "cup-2025", "lotus")
    gaps = [habits.gap(h) for h in out.habits]
    assert gaps == sorted(gaps, reverse=True)
    assert len(set(gaps)) > 1  # an order, not a tie


# the strength of a habit comes from the evaluation notes it is handed, none without one
def test_a_habit_carries_the_strength_of_its_evaluation_note(league: Connection) -> None:
    noted: habits.Strengths = {
        (HabitKey.spacing, Side.attacker): Strength.weak,
        (HabitKey.operator_gun_buys, None): Strength.weak,
    }
    by_key = {
        h.key: h.strength for h in habits.build(league, TANGO, "cup-2025", "lotus", noted).habits
    }
    assert by_key[HabitKey.spacing] == Strength.weak
    assert by_key[HabitKey.operator_gun_buys] == Strength.weak  # pooled sides: one note
    assert by_key[HabitKey.pistol] == Strength.none
    assert {h.strength for h in habits.build(league, TANGO, "cup-2025", "lotus").habits} == {
        Strength.none
    }


def test_the_early_cast_habits_are_history_with_a_share_of_casts_and_of_rounds(
    league: Connection,
) -> None:
    out = habits.build(league, TANGO, "all")
    early = [h for h in out.habits if h.key in UTILITY_KEYS]
    assert len(early) == 6  # three habits, once per side
    assert {(h.evidence, h.test) for h in early} == {
        (Evidence.history, f"habit.{key}") for key in UTILITY_KEYS
    }
    assert all(h.rate.n >= h.rate.x for h in early)
    assert {h.rate.unit for h in early} == {Unit.casts, Unit.rounds}


def test_no_lost_pistol_means_no_recent_blend_and_no_field_in_the_answer(
    league: Connection,
) -> None:
    page = habits.build(league, TANGO, "all")
    shown = habits.with_recent(league, TANGO, "all", page, Evidence.estimated)
    light = next(h for h in shown.habits if h.key == HabitKey.light_buy)
    assert light.shrunk is None  # the league has no lost pistol either
    assert all(h.recent is None for h in shown.habits)
    assert all("recent" not in h.model_dump() for h in shown.habits)
