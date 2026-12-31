from typing import TYPE_CHECKING

import pytest

from support.world import Side, World
from val_scout.core.numbers.evidence import Share
from val_scout.schemas.enums import BuyKind, HabitKey
from val_scout.schemas.enums import Side as Playing
from val_scout.services.fights import lurk
from val_scout.services.matches.slices import Slice
from val_scout.services.rounds import habits

if TYPE_CHECKING:
    from support.world import Open
    from val_scout.dao.store import Store
    from val_scout.schemas.rounds.habits import Habit, HabitsOut


def share(count: int, total: int) -> Share:
    return Share(count=count, total=total)


def league() -> World:
    world = World()
    world.game(Side("a", buys={2: "half", 14: "eco"}), Side("b", buys={2: "eco"}))
    world.kill(1, 15.0, ("a", 0), ("b", 0))
    world.kill(1, 18.0, ("b", 1), ("a", 0))
    world.kill(1, 22.0, ("a", 1), ("b", 1))
    world.kill(2, 25.0, ("b", 0), ("a", 0))
    world.kill(2, 31.0, ("a", 1), ("b", 0))
    world.kill(14, 5.0, ("b", 0), ("a", 0))
    world.spike(1, 30.0, ("a", 4), alive=4, far=1)
    world.spike(2, 55.0, ("a", 4), alive=5, far=2)
    world.spike(8, 20.0, ("a", 4), alive=3, far=0)
    five = ("jett", "sova", "omen", "killjoy", "viper")
    world.game(Side("c", five), Side("d", five))
    for seat, u in enumerate((0.5, 0.5, 0.52, 0.52, 0.9)):
        world.stand(3, ("c", seat), (u, 0.5))
    return world


@pytest.fixture(scope="module")
def data(store: Open) -> Store:
    return store(league())


@pytest.fixture(scope="module")
def ours(data: Store) -> HabitsOut:
    return habits.build(data, Slice("a", "all", "ascent"))


def _habit(found: HabitsOut, key: HabitKey, side: Playing | None = None) -> Habit:
    return next(h for h in found.habits if (h.key, h.side) == (key, side))


def test_each_habit_counts_its_chances(ours: HabitsOut) -> None:
    attack, defend = Playing.attacker, Playing.defender
    assert _habit(ours, HabitKey.pace, attack).rate == share(1, 2)
    assert _habit(ours, HabitKey.pace, defend).rate == share(1, 1)
    assert _habit(ours, HabitKey.trade, attack).rate == share(1, 2)
    assert _habit(ours, HabitKey.post_plant, attack).rate == share(2, 3)
    assert _habit(ours, HabitKey.spacing, attack).rate == share(3, 12)
    assert _habit(ours, HabitKey.pistol).rate == share(2, 2)


def test_the_round_after_a_pistol_depends_on_its_result(data: Store, ours: HabitsOut) -> None:
    assert ours.bonus is not None
    assert ours.bonus.buys[BuyKind.half] == ours.bonus.buys[BuyKind.eco] == share(1, 2)
    assert ours.bonus.won == share(2, 2)
    theirs = habits.build(data, Slice("b", "all"))
    assert _habit(theirs, HabitKey.light_buy).rate == share(2, 2)
    assert _habit(theirs, HabitKey.light_buy).league == share(2, 2)


def test_the_attack_line_counts_the_whole_side(ours: HabitsOut) -> None:
    assert ours.macro is not None
    assert ours.macro.plant_before_40 == share(2, 12)


def test_the_comp_comes_with_a_map_beside_the_leagues_top_comp(
    data: Store, ours: HabitsOut
) -> None:
    comp = _habit(ours, HabitKey.comp)
    assert (comp.comp, comp.rate) == (["jett", "killjoy", "omen", "raze", "sova"], share(1, 1))
    assert comp.league == share(2, 2)
    without = habits.build(data, Slice("a", "all"))
    assert HabitKey.comp not in {h.key for h in without.habits}


def test_the_habit_furthest_from_the_league_leads(ours: HabitsOut) -> None:
    gaps = [habits.gap(h) for h in ours.habits]
    assert gaps == sorted(gaps, reverse=True)


def test_a_player_far_from_the_others_lurks(data: Store) -> None:
    far, near = (lurk.build(data, Slice("c", "all"), player) for player in (304, 300))
    assert far is not None
    assert near is not None
    assert (far.rounds, far.map) == (share(1, 1), "ascent")
    assert near.rounds == share(0, 1)
