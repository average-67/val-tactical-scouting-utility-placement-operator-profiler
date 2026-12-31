from datetime import timedelta
from typing import TYPE_CHECKING

import pytest

from support.world import START, Side, World
from val_scout.core.numbers.evidence import Share
from val_scout.schemas.enums import Side as Playing
from val_scout.services.matches.slices import Slice
from val_scout.services.spots import build as spots

if TYPE_CHECKING:
    from support.world import Open
    from val_scout.dao.store import Store
    from val_scout.schemas.map.spots import Spot

SITE = (0.3, 0.7)
WEST = (-1.0, 0.0, 0.0)
S = Slice("a", "all", "ascent")


def share(count: int, total: int) -> Share:
    return Share(count=count, total=total)


def league() -> World:
    world = World()
    for day in range(5):
        event = "Masters Toronto 2026" if day < 3 else "Champions Paris 2026"
        when = START + timedelta(days=7 * day)
        world.game(Side("a", buys={2: "eco"}), Side("b"), event=event, when=when)
        for number in range(1, 5):
            world.cast(number, 3.0, ("a", 1), "recon-bolt", SITE)
            world.cast(number, 3.0, ("b", 3), "nanoswarm", SITE)
        for pair in ("cd", "ef"):
            world.game(Side(pair[0]), Side(pair[1]), event=event, when=when)
            for number in range(1, 4):
                world.cast(number, 3.0, (pair[0], 1), "recon-bolt", SITE, view=WEST)
            world.game(Side(pair[1]), Side(pair[0]), event=event, when=when)
            world.cast(1, 3.0, (pair[1], 1), "recon-bolt", SITE)
    return world


@pytest.fixture(scope="module")
def data(store: Open) -> Store:
    return store(league())


@pytest.fixture(scope="module")
def bolt(data: Store) -> Spot:
    found = spots.build(data, S) or pytest.fail("no spots")
    return next(s for s in found.spots if s.ability == "recon-bolt")


def test_a_spot_counts_rounds_and_maps_of_the_agent(bolt: Spot) -> None:
    assert (bolt.side, bolt.callout, bolt.agent) == (Playing.attacker, "B Site", "sova")
    assert (bolt.rounds, bolt.maps) == (share(20, 60), share(5, 5))
    assert {b.value: s for b, s in bolt.by_buy.items() if s.count} == {
        "pistol": share(5, 5),
        "eco": share(5, 5),
        "full": share(10, 50),
    }
    assert (bolt.early, bolt.median_s, bolt.players) == (share(20, 20), 3.0, ["a-1"])


def test_the_league_is_the_games_without_the_team(bolt: Spot) -> None:
    assert bolt.league == share(5 * 2 * 4, 5 * 4 * 19)


def test_a_spot_of_one_player_far_above_the_league_has_an_owner(bolt: Spot) -> None:
    assert bolt.owner == "a-1"


def test_the_aim_needs_casts_that_look_one_way(bolt: Spot) -> None:
    assert bolt.aim is not None
    assert (bolt.aim.steady, bolt.aim.within, bolt.aim.pitch) == (1.0, share(20, 20), 0)
    assert bolt.aim.league == share(10, 40)


def test_a_spot_is_checked_against_the_newest_event(bolt: Spot) -> None:
    assert bolt.check is not None
    assert (bolt.check.older, bolt.check.newer, bolt.check.holds) == (
        share(12, 36),
        share(8, 24),
        True,
    )
    assert bolt.concentration is not None
    assert (bolt.concentration.top, bolt.concentration.warn) == (share(4, 20), False)
    assert [g.opponent for g in bolt.games] == ["b"] * 5


def test_the_window_cuts_the_team_and_the_league(data: Store) -> None:
    found = spots.build(data, Slice("a", "champions-paris-2026", "ascent"))
    assert found is not None
    [spot] = found.spots
    assert (spot.rounds, spot.league, spot.owner) == (share(8, 24), share(16, 152), None)


def test_the_abilities_of_a_team(data: Store) -> None:
    found = spots.build(data, S)
    assert found is not None
    [row] = found.abilities
    assert (row.ability, row.uses, row.rounds) == ("recon-bolt", share(20, 20), share(20, 95))
    assert spots.build(data, Slice("a", "all", "bind")) is None
