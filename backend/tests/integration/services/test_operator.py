from datetime import timedelta
from typing import TYPE_CHECKING

import pytest

from support.world import START, Side, World
from val_scout.core.evidence import Share
from val_scout.core.floor import cell_at
from val_scout.schemas.enums import BuyKind, Weapon
from val_scout.schemas.enums import Side as Playing
from val_scout.services.operator import holds, timing
from val_scout.services.slices import Slice

if TYPE_CHECKING:
    from support.world import Open
    from val_scout.dao.store import Store
    from val_scout.schemas.operator import OperatorOut
    from val_scout.schemas.operator_timing import OperatorTimingOut

NEST, TARGET = (0.32, 0.72), (0.52, 0.52)
S = Slice("a", "all")


def share(count: int, total: int) -> Share:
    return Share(count=count, total=total)


def league() -> World:
    world = World()
    held = {(3, 0): "operator", (7, 0): "operator", (14, 0): "operator", (15, 1): "operator"}
    for number in range(2):
        when = START + timedelta(days=number)
        ours = Side("a", buys={14: "half"}, guns=held if not number else {(16, 0): "operator"})
        world.game(ours, Side("b"), number=1 + 2 * number, when=when)
        for second in (20.0, 30.0):
            world.kill(16, second, ("a", 0), ("b", 0), weapon="operator", stood=NEST, fell=TARGET)
        world.stand(16, ("a", 0), NEST, weapon="operator", until=30)
    world.kill(7, 9.0, ("b", 0), ("a", 0), game=1)
    world.kill(17, 9.0, ("a", 0), ("b", 0), weapon="operator", game=2)
    world.game(Side("c", guns={(3, 0): "operator"}), Side("d"), when=START)
    world.kill(3, 9.0, ("c", 0), ("d", 0), weapon="operator")
    return world


@pytest.fixture(scope="module")
def data(store: Open) -> Store:
    return store(league())


@pytest.fixture(scope="module")
def ours(data: Store) -> OperatorOut:
    return holds.build(data, S) or pytest.fail("no answer")


@pytest.fixture(scope="module")
def timed(data: Store) -> OperatorTimingOut:
    return timing.build(data, S.on("ascent"))


def test_rounds_with_the_gun_by_side_and_buy(ours: OperatorOut) -> None:
    assert (ours.hold.attacker, ours.hold.defender) == (share(2, 24), share(3, 14))
    assert ours.gun_buys == ours.hold
    assert ours.by_buy[BuyKind.half] == share(1, 2)
    assert ours.by_buy[BuyKind.pistol] == share(0, 4)
    assert (ours.won_with, ours.won_without) == (share(4, 5), share(22, 33))
    assert (ours.league_hold.attacker, ours.league_won_with) == (share(1, 19), share(1, 1))
    number = ours.by_map_number
    assert number is not None
    assert (number.early, number.late) == (share(3, 16), share(1, 16))


def test_who_holds_it(ours: OperatorOut) -> None:
    assert (ours.main_holder, ours.changes_hands) == ("a-0", share(1, 2))
    assert [(p.player, p.held, p.maps) for p in ours.by_player] == [
        ("a-0", share(4, 5), share(2, 2)),
        ("a-1", share(1, 5), share(1, 2)),
    ]
    assert [(h.agent, h.player, h.last_map_holder) for h in ours.last_holder] == [
        ("jett", "a-0", True),
        ("sova", "a-1", False),
    ]
    assert (ours.opening_duels, ours.league_opening_duels) == (share(1, 2), share(1, 1))


def test_a_kill_without_the_gun_bought_is_a_pickup(ours: OperatorOut) -> None:
    assert ours.pickups == share(2, 3)


def test_other_guns_have_the_short_answer(data: Store) -> None:
    found = holds.build(data, S, Weapon.odin)
    assert found is not None
    assert (found.hold.attacker, found.by_player, found.tiers) == (share(0, 24), [], [])


def test_the_holder_is_seen_on_the_defence(timed: OperatorTimingOut) -> None:
    first = timed.windows[0]
    assert [(c.cell, c.rounds) for c in first.cells] == [(cell_at(*NEST), share(2, 14))]
    assert first.no_operator_alive.total == 14
    assert timed.windows[3].cells == []


def test_kills_and_angles_of_the_gun(timed: OperatorTimingOut) -> None:
    side = timed.kills.names["side"].index("defender")
    assert [cell_at(*NEST), side, 4] in timed.kills.rows
    [angle] = timed.angles
    assert (angle.side, angle.kills, angle.series) == (Playing.defender, share(4, 5), 2)
