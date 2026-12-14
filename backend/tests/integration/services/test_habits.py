from collections import Counter
from typing import TYPE_CHECKING

from support.build_db import TANGO
from val_scout.core.evidence import Rate
from val_scout.schemas.enums import HabitKey, Unit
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
    assert got["operator", "attacker"] == (4, 4, 0, 8)
    assert got["operator", "defender"] == (4, 8, 0, 4)
    assert got["post_plant", "attacker"] == (0, 4, 0, 0)
    assert got["spacing", "attacker"] == (4, 16, 0, 0)
    assert got["pistol", None] == (4, 4, 0, 4)
    assert [h.repeats for h in out.habits if h.key == HabitKey.pistol] == [False]
    assert HabitKey.comp not in {h.key for h in out.habits}


def test_the_comp_habit_comes_with_a_map(league: Connection) -> None:
    out = habits.build(league, TANGO, "cup-2025", "lotus")
    comp = out.habits[-1]
    assert comp.key == HabitKey.comp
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
