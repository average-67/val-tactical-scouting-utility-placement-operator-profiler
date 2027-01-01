from datetime import timedelta
from typing import TYPE_CHECKING

import pytest

from support.world import START, Side, World
from val_scout.core.map.floor import cell_at
from val_scout.core.numbers.evidence import Share
from val_scout.schemas.enums import ComboKind, FightKind
from val_scout.schemas.enums import Side as Playing
from val_scout.services.fights import fight_cells
from val_scout.services.map import maps
from val_scout.services.matches.slices import Slice

if TYPE_CHECKING:
    from support.world import Open
    from val_scout.dao.store import Store
    from val_scout.schemas.map.maps import FightsLayer, UtilityLayer

MID, SITE = (0.5, 0.5), (0.32, 0.72)
ATTACK = 12 + 12
S = Slice("a", "all", "ascent")


def share(count: int, total: int) -> Share:
    return Share(count=count, total=total)


def league() -> World:
    world = World()
    for number in range(2):
        world.game(Side("a"), Side("b"), when=START + timedelta(days=number))
        world.cast(1, 4.0, ("a", 2), "dark-cover", MID)
        world.cast(1, 4.5, ("a", 2), "dark-cover", MID)
        world.cast(1, 6.0, ("a", 2), "paranoia", SITE)
        for at in (-5.0, 1.0, 2.0, 3.0):
            world.cast(13, at, ("a", 3), "nanoswarm", SITE)
        world.damage(13, ("a", 3), ("b", 0), ability="nanoswarm", place=SITE)
        world.damage(13, ("a", 3), ("b", 1), ability="nanoswarm", place=SITE)
        for second in (20.0, 30.0):
            world.kill(2, second, ("a", 0), ("b", 0), stood=MID, fell=SITE)
        world.kill(2, 40.0, ("b", 0), ("a", 1), stood=SITE, fell=MID)
    world.cast(3, 9.0, ("a", 2), "dark-cover", (2.0, 0.5))
    return world


@pytest.fixture(scope="module")
def data(store: Open) -> Store:
    return store(league())


@pytest.fixture(scope="module")
def layer(data: Store) -> UtilityLayer:
    return maps.build(data, S) or pytest.fail("no layer")


@pytest.fixture(scope="module")
def fights(data: Store) -> FightsLayer:
    return fight_cells.build(data, S) or pytest.fail("no fights")


def test_a_row_counts_rounds_and_casts_per_cell(layer: UtilityLayer) -> None:
    names = layer.names
    rows = {
        (row[0], names["side"][row[1]], names["ability"][row[2]]): row[4:] for row in layer.rows
    }
    assert rows == {
        (cell_at(*MID), "attacker", "dark-cover"): [2, ATTACK, 4],
        (cell_at(*SITE), "attacker", "paranoia"): [2, ATTACK, 2],
        (cell_at(*SITE), "defender", "nanoswarm"): [2, 14, 8],
    }
    assert {(c.cell, c.side): c.rounds for c in layer.cells_any} == {
        (cell_at(*MID), Playing.attacker): share(2, ATTACK),
        (cell_at(*SITE), Playing.attacker): share(2, ATTACK),
        (cell_at(*SITE), Playing.defender): share(2, 14),
    }


def test_the_time_of_utility_counts_rounds_and_two_smokes(layer: UtilityLayer) -> None:
    by = {(t.start, t.kind): (t.rounds_with, t.rounds_two_plus) for t in layer.by_time}
    assert by == {
        (0, "placeable"): (share(2, 38), None),
        (0, "smoke"): (share(2, 38), share(2, 38)),
        (5, "flash"): (share(2, 38), None),
        (5, "smoke"): (share(1, 38), share(0, 38)),
    }
    assert [s.rounds for s in layer.smoke_by] == [share(3, 38)] * 4


def test_combos_hits_and_stacks(layer: UtilityLayer) -> None:
    combos = {c.combo: c.rounds for c in layer.combos}
    assert combos[ComboKind.flash_smoke] == combos[ComboKind.flash_combo] == share(2, 5)
    assert combos[ComboKind.flash_wall] == share(0, 5)
    [hit] = layer.hits
    assert (hit.cell, hit.ability, hit.rounds) == (cell_at(*SITE), "nanoswarm", share(2, 2))
    [stack] = layer.stacked
    assert (stack.area, stack.kind, stack.rounds) == ("B Site", "placeable", share(2, 14))


def test_fights_are_counted_at_the_place_of_the_own_player(fights: FightsLayer) -> None:
    cells = {(c.kind, c.weapon): c for c in fights.cells}
    kills, deaths = cells[FightKind.kill, "vandal"], cells[FightKind.death, "vandal"]
    assert (kills.cell, kills.callout, kills.count) == (cell_at(*MID), "Mid Courtyard", share(4, 4))
    assert [(b.player, b.agent, b.count) for b in kills.by] == [("a-0", "jett", 4)]
    assert (deaths.cell, deaths.count) == (cell_at(*MID), share(2, 2))
    assert cells[FightKind.kill, None].count == share(4, 4)


def test_a_sight_line_needs_kills_in_two_series(fights: FightsLayer) -> None:
    [line] = fights.sight_lines
    assert (line.weapon, line.kills, line.series, line.player) == ("vandal", share(4, 4), 2, "a-0")
    assert line.bearing == 129
    [far] = fights.ranges
    assert (far.close.total, far.close.count + far.mid.count + far.long.count) == (4, 4)


def test_a_map_without_casts_has_no_layer(data: Store) -> None:
    assert maps.build(data, Slice("a", "all", "bind")) is None
    assert fight_cells.build(data, Slice("a", "all", "bind")) is None
