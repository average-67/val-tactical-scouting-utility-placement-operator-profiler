from typing import TYPE_CHECKING

import pytest

from support.world import Side, World
from val_scout.core.numbers.evidence import Share
from val_scout.schemas.enums import Side as Playing
from val_scout.services.matches.slices import Slice
from val_scout.services.rounds import spike

if TYPE_CHECKING:
    from support.world import Open
    from val_scout.schemas.rounds.spike import SpikeSide

B_SITE, A_SITE = (0.3, 0.7), (0.5, 0.2)


def share(count: int, total: int) -> Share:
    return Share(count=count, total=total)


def league() -> World:
    world = World()
    world.game(Side("a"), Side("b"))
    world.spike(1, 20.0, ("a", 4), B_SITE)
    world.spike(2, 50.0, ("a", 4), B_SITE)
    world.spike(8, 70.0, ("a", 3), A_SITE)
    world.spike(14, 40.0, ("b", 4), A_SITE)
    world.spike(14, 45.0, ("a", 0), A_SITE, action="defuse_started")
    world.spike(14, 50.0, ("a", 0), A_SITE, action="defuse_started")
    world.spike(8, 75.0, ("b", 0), A_SITE, action="defuse_started")
    for team, side in (("a", "attacker"), ("a", "attacker"), ("b", "defender")):
        world.add("orbs", game=1, map="ascent", round=2, team=team, side=side, u=0.5, v=0.5)
    world.game(Side("c"), Side("d"))
    world.spike(1, 20.0, ("c", 4), A_SITE)
    return world


@pytest.fixture(scope="module")
def sides(store: Open) -> dict[Playing, SpikeSide]:
    found = spike.build(store(league()), Slice("a", "all"))
    assert found is not None
    [only] = found.maps
    return {s.side: s for s in only.sides}


def test_plants_by_site_time_and_player(sides: dict[Playing, SpikeSide]) -> None:
    attack = sides[Playing.attacker]
    assert (attack.planted, attack.won) == (share(3, 12), share(2, 3))
    assert (attack.league, attack.league_won) == (share(1, 19), share(1, 1))
    assert [t.planted.count for t in attack.times] == [1, 1, 1]
    assert [(s.site, s.planted, s.league, s.won) for s in attack.sites] == [
        ("B Site", share(2, 3), share(0, 1), share(2, 2)),
        ("A Site", share(1, 3), share(1, 1), share(0, 1)),
    ]
    assert [(p.player, p.count) for p in attack.planters] == [("a-4", 2), ("a-3", 1)]


def test_a_defence_faces_the_plants_of_the_other_team(sides: dict[Playing, SpikeSide]) -> None:
    defence = sides[Playing.defender]
    assert (defence.planted, defence.won, defence.planters) == (share(1, 7), share(1, 1), [])


def test_a_tap_is_a_round_with_more_than_one_defuse_start(
    sides: dict[Playing, SpikeSide],
) -> None:
    assert sides[Playing.defender].tapped == share(1, 1)
    assert sides[Playing.attacker].tapped == share(0, 1)


def test_an_orb_is_shared_between_the_two_teams(sides: dict[Playing, SpikeSide]) -> None:
    [orb] = sides[Playing.attacker].orbs
    assert (orb.callout, orb.taken) == ("Mid Courtyard", share(2, 3))
    assert sides[Playing.defender].orbs == []


def test_a_map_without_detail_is_not_listed(store: Open) -> None:
    world = World()
    world.game(Side("a"), Side("b"), detail=False)
    assert spike.build(store(world), Slice("a", "all")) is None
