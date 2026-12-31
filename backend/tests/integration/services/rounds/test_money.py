from typing import TYPE_CHECKING, Any

import pytest

from support.world import WON, Side, World
from val_scout.services.matches.slices import Slice
from val_scout.services.rounds import money

if TYPE_CHECKING:
    from support.world import Open
    from val_scout.schemas.rounds.money import Money

PLENTY, LITTLE = 22_000, 15_000


def _world(**games: Any) -> World:
    world = World()
    poor = Side("a", buys=dict.fromkeys(range(2, 25), "half"))
    for number in range(8):
        world.game(poor, Side("b"), map_name=("ascent", "bind")[number % 2], **games)
        world.game(Side("c"), Side("d"), map_name=("ascent", "bind")[number % 2], **games)
    return world


def _whole(store: Open, world: World, s: Slice) -> Money:
    return next(m for m in money.build(store(world), s) if m.side is None)


def test_a_steady_gap_over_eight_maps_is_clear(store: Open) -> None:
    found = _whole(store, _world(), Slice("a", "all"))
    [league] = found.leagues
    assert (found.maps, found.gear.middle, league.gear.middle) == (8, LITTLE, PLENTY)
    assert (league.maps, league.gear.clear, league.left.clear) == (8, True, False)
    assert found.gear.by_round[0] == 4_000


def test_a_gap_over_fewer_maps_is_not_clear(store: Open) -> None:
    found = _whole(store, _world(), Slice("a", "all", "ascent"))
    assert (found.maps, found.leagues[0].gear.clear) == (4, False)


def test_both_halves_share_a_round_and_overtime_is_left_out(store: Open) -> None:
    world = World()
    world.game(Side("a"), Side("b"), won="1" * 12 + "2" * 12 + "1212" + "11")
    found = _whole(store, world, Slice("a", "all"))
    assert found.maps_by_round == [1] * 12
    assert found.rounds == 16


def test_the_own_competition_stands_beside_every_game(store: Open) -> None:
    world = World()
    world.game(Side("a"), Side("b"), league="Masters")
    world.game(Side("c"), Side("d"), league="Masters")
    world.game(Side("e"), Side("f"), league="Champions", event="Champions Paris 2026")
    found = _whole(store, world, Slice("a", "all"))
    assert [(m.name, m.maps) for m in found.leagues] == [(None, 2), ("Masters", 1)]


def test_a_map_with_both_sides_in_one_half_is_left_out(store: Open) -> None:
    world = World()
    world.game(Side("a"), Side("b"), won=WON)
    for row in world.rows["round_facts"]:
        if row["round"] == 3:
            row["side"] = {"attacker": "defender", "defender": "attacker"}[row["side"]]
    assert money.build(store(world), Slice("a", "all")) == []


@pytest.mark.parametrize("side", ["attacker", "defender"])
def test_a_side_counts_its_rounds_only(store: Open, side: str) -> None:
    world = World()
    world.game(Side("a"), Side("b"))
    found = next(m for m in money.build(store(world), Slice("a", "all")) if m.side == side)
    assert found.rounds == {"attacker": 8, "defender": 4}[side]
