from typing import TYPE_CHECKING

import pytest

from support.world import Side, World
from val_scout.core.map.floor import cell_at
from val_scout.core.rules import SIDES
from val_scout.schemas.enums import Gun
from val_scout.services.map import positions
from val_scout.services.matches.slices import Slice

if TYPE_CHECKING:
    from support.world import Open
    from val_scout.dao.store import Store

NEST, LONG = (0.32, 0.72), (0.52, 0.52)
S = Slice("a", "all", "ascent")


@pytest.fixture(scope="module")
def data(store: Open) -> Store:
    world = World()
    world.game(Side("a"), Side("b"))
    world.stand(16, ("a", 0), NEST, weapon="operator", until=30)
    world.stand(17, ("a", 1), LONG, weapon=None, until=10)
    world.stand(16, ("b", 0), LONG, weapon="operator")
    return store(world)


def test_seconds_by_place_time_player_and_agent(data: Store) -> None:
    found = positions.build(data, S, Gun.operator).layer
    assert found.names["player"] == ["a-0"]
    assert found.names["agent"] == ["jett"]
    at, side = cell_at(*NEST), SIDES.index("defender")
    assert found.rows == [[at, side, 0, 0, 0, 20], [at, side, 1, 0, 0, 14]]


def test_every_gun_counts_a_player_with_a_sidearm_too(data: Store) -> None:
    found = positions.build(data, S).layer
    assert found.names["player"] == ["a-0", "a-1"]


def test_a_gun_nobody_held_has_no_place(data: Store) -> None:
    assert positions.build(data, S, Gun.ares).layer.rows == []
