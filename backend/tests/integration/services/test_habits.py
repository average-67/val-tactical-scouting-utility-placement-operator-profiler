from collections import Counter
from typing import TYPE_CHECKING

import pytest

from support import build_db
from support.build_db import OSCAR, TANGO
from val_scout.core.evidence import Evidence, Rate
from val_scout.core.rules import SHRINK
from val_scout.schemas.enums import HabitKey, Side, Strength, Unit
from val_scout.services import habits

if TYPE_CHECKING:
    from pathlib import Path

    from sqlalchemy import Connection


def _values(out: habits.HabitsOut) -> dict[tuple[str, str | None], tuple[int, ...]]:
    return {(h.key.value, h.side): (h.rate.x, h.rate.n, h.league.x, h.league.n) for h in out.habits}


def test_habits_against_the_other_teams(league: Connection) -> None:
    out = habits.build(league, TANGO, "all")
    got = _values(out)
    # three kept maps; the Ascent map is a unit of one and left out
    assert got["pace", "attacker"] == (3, 6, 3, 3)  # Tango's rounds 1-2 vs Oscar's attack (3)
    assert got["pace", "defender"] == (3, 3, 3, 6)
    assert got["trade", "attacker"] == (3, 6, 0, 3)
    assert got["trade", "defender"] == (0, 0, 0, 3)
    assert got["operator_gun_buys", "attacker"] == (3, 3, 0, 6)
    assert got["operator_gun_buys", "defender"] == (3, 6, 0, 3)
    assert got["post_plant", "attacker"] == (0, 3, 0, 0)
    assert got["spacing", "attacker"] == (3, 12, 0, 0)
    assert got["pistol", None] == (3, 3, 0, 3)
    # Oscar lost the pistol of each kept map and bought 6,000, 6,000 and 2,000 in the next round
    assert got["light_buy", None] == (0, 0, 2, 3)
    assert _values(habits.build(league, OSCAR, "all"))["light_buy", None] == (2, 3, 0, 0)
    assert [(h.evidence, h.test) for h in out.habits if h.key == HabitKey.pistol] == [
        (Evidence.history, "habit.pistol")
    ]
    assert HabitKey.comp not in {h.key for h in out.habits}


def test_the_comp_habit_comes_with_a_map(league: Connection) -> None:
    out = habits.build(league, TANGO, "cup-2025", "lotus")
    comp = next(h for h in out.habits if h.key == HabitKey.comp)
    assert (comp.rate.x, comp.rate.n, comp.league.x, comp.league.n) == (2, 3, 3, 3)
    assert comp.comp == ["astra", "jett", "omen", "sova", "viper"]
    assert _values(out) | {("comp", None): ()} == _values(habits.build(league, TANGO, "all")) | {
        ("comp", None): ()
    }


def test_seen_counts_the_maps_where_the_habit_happened(league: Connection) -> None:
    out = habits.build(league, TANGO, "all")
    seen = {
        (h.key.value, h.side.value if h.side else None): (h.seen.x, h.seen.n, h.seen.unit.value)
        for h in out.habits
    }
    assert seen["pace", "attacker"] == (3, 3, "maps")  # 3 kept maps, a first kill in each
    assert seen["post_plant", "attacker"] == (0, 3, "maps")  # planted in each, none won
    assert seen["trade", "defender"] == (0, 0, "maps")  # no deaths: no map with a sample
    assert seen["pistol", None] == (3, 3, "maps")  # the two sides of a map count once
    assert all(h.seen.x <= h.seen.n for h in out.habits)


def test_seen_over_one_map_is_left_out() -> None:
    mine = Counter({(HabitKey.pace, "seen_x"): 1, (HabitKey.pace, "seen_n"): 1})
    assert habits.seen_of(mine, HabitKey.pace) == Rate(x=0, n=0, unit=Unit.maps, hidden=True)
    assert habits.seen_of(Counter(), HabitKey.pace) == Rate(x=0, n=0, unit=Unit.maps)  # no maps


def test_rates_hide_one_contributing_map_for_each_team(tmp_path: Path) -> None:
    data = build_db.tables()
    data["kills"] = [row for row in data["kills"] if row["game_id"] == "g1"]
    for row in data["team_round"]:
        if row["buy"] == "pistol":
            row["buy"] = "eco" if row["game_id"] != "g1" else "pistol"
        elif row["game_id"] == "g1" and row["round"] == 3:
            row["buy"] = "pistol"
        elif row["team_id"] == TANGO and row["game_id"] in ("g2", "g3"):
            row["buy"] = "eco"
    engine = build_db.write(tmp_path / "build.duckdb", data)
    try:
        with engine.connect() as conn:
            result = habits.build(conn, TANGO, "all")
    finally:
        engine.dispose()
    found = {(h.key, h.side): h for h in result.habits}
    pace = found[HabitKey.pace, Side.attacker]
    assert pace.rate == Rate(x=0, n=0, unit=Unit.rounds, hidden=True)
    assert pace.league == Rate(x=0, n=0, unit=Unit.rounds, hidden=True)
    operator = found[HabitKey.operator_gun_buys, Side.attacker]
    assert operator.rate == Rate(x=0, n=0, unit=Unit.rounds, hidden=True)
    assert operator.league == Rate(x=0, n=5, unit=Unit.rounds)
    pistol = found[HabitKey.pistol, None]
    assert pistol.rate == Rate(x=0, n=0, unit=Unit.rounds, hidden=True)
    assert pistol.league == Rate(x=0, n=0, unit=Unit.rounds, hidden=True)


# the team's rate shrunk towards the league's on the same map: (x + k * league) / (n + k); the raw
# rate stays x/n
def test_the_shrunk_rate_pulls_the_team_towards_the_league(league: Connection) -> None:
    out = habits.build(league, TANGO, "all")
    pace = next(h for h in out.habits if (h.key, h.side) == (HabitKey.pace, Side.attacker))
    k = SHRINK[HabitKey.pace, Side.attacker]
    assert pace.shrunk == pytest.approx((3 + k * 3 / 3) / (6 + k), abs=1e-3)
    assert (pace.rate.x, pace.rate.n) == (3, 6)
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
