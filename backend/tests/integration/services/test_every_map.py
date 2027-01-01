from typing import TYPE_CHECKING

import pytest

from support.world import Side, World
from val_scout.core.numbers.evidence import Share
from val_scout.schemas.enums import GunSource, RoundEnd
from val_scout.schemas.enums import Side as Plays
from val_scout.services.matches.slices import Slice
from val_scout.services.players import players
from val_scout.services.rounds import overview, spike
from val_scout.services.veto import history

if TYPE_CHECKING:
    from support.world import Open
    from val_scout.dao.store import Store

US = Slice("a", "all")


def of(count: int, total: int) -> Share:
    return Share(count=count, total=total)


@pytest.fixture(scope="module")
def store(store: Open) -> Store:
    world = World()
    world.game(Side("a"), Side("b"), won="12" * 12 + "11", series="one")
    world.game(Side("a"), Side("b"), won="2" * 13, series="one", number=2, detail=False)
    for row, ended in zip(
        [r for r in world.rows["rounds"] if (r["game"], r["team"], r["won"]) == (1, "a", True)],
        ["explosion", "explosion", "elimination"],
        strict=False,
    ):
        for r in world.rows["rounds"]:
            if (r["game"], r["round"]) == (1, row["round"]):
                r["win_type"] = ended
    ace, helper = world.player(("a", 0)), world.player(("a", 1))
    for row in world.rows["rosters"]:
        if row["player"] == ace:
            row |= {"kills": 10, "deaths": 4, "assists": 1, "orbs": 2}
    for game, detail in ((1, True), (2, False)):
        shared = {"game": game, "team": "a", "detail": detail}
        world.add("weapon_kills", **shared, player=ace, weapon="vandal", kills=8)
        world.add("assists", **shared, killer=ace, assister=helper, kills=3)
    gun = next(r for r in world.rows["loadouts"] if r["team"] == "a" and r["weapon"])
    gun["gun_from"] = "kept"
    for number, starts in ((2, 1), (3, 2)):
        world.spike(number, 30.0, ("a", 4), game=1)
        for again in range(starts):
            world.spike(number, 40.0 + again, ("b", 2), action="defuse_started", game=1)
    for number, team in ((1, "a"), (2, "a"), (3, "b")):
        plays = "attacker" if team == "a" else "defender"
        shared = {"game": 1, "map": "ascent", "round": number}
        world.add("orbs", **shared, team=team, side=plays, u=0.5 + number / 100, v=0.25)
    world.veto("one", ("pick", "a", "ascent"), ("pick", "b", "bind"), ("decider", None, "haven"))
    first, second, _ = world.rows["vetoes"]
    first |= {"side_by": "b", "side": "attacker"}
    second |= {"side_by": "a", "side": "attacker"}
    return store(world)


def test_players_count_maps_without_round_detail_too(store: Store) -> None:
    found = players.build(store, US)
    assert found is not None
    ace = next(p for p in found.players if p.name == "a-0")
    assert ace.totals.model_dump(include={"maps", "kills", "deaths", "assists", "orbs"}) == {
        "maps": 2,
        "kills": 20,
        "deaths": 8,
        "assists": 2,
        "orbs": 4,
    }
    assert [(k.weapon, k.kills) for k in ace.weapon_kills] == [
        ("vandal", of(16, 20)),
        ("ability", of(4, 20)),
    ]
    [pair] = found.assists
    assert (pair.killer, pair.assister, pair.kills) == ("a-0", "a-1", of(6, 20))


def test_rounds_end_by_the_spike_or_by_kills_and_overtime_is_counted(store: Store) -> None:
    found = overview.build(store, US)
    assert found is not None
    ends = {(e.side, e.won, e.ended): e.rounds for e in found.endings}
    assert ends[Plays.attacker, True, RoundEnd.spike] == of(2, 7)
    assert ends[Plays.attacker, True, RoundEnd.elimination] == of(5, 7)
    assert (Plays.attacker, True, RoundEnd.defuse) not in ends
    assert found.overtime == of(1, 1)


def test_guns_are_counted_by_where_they_came_from(store: Store) -> None:
    found = overview.build(store, US)
    assert found is not None
    guns = {g.source: g.guns for g in found.guns_from}
    assert guns[GunSource.kept].count == 1
    assert guns[GunSource.bought].count == guns[GunSource.kept].total - 1


def test_a_defuse_begun_twice_in_a_round_is_a_tap(store: Store) -> None:
    found = spike.build(store, US)
    assert found is not None
    [attack] = [s for s in found.maps[0].sides if s.side == Plays.attacker]
    assert attack.tapped == of(1, 2)


def test_orbs_near_each_other_are_one_place(store: Store) -> None:
    found = spike.build(store, US)
    assert found is not None
    [attack] = [s for s in found.maps[0].sides if s.side == Plays.attacker]
    [orb] = attack.orbs
    assert orb.taken == of(2, 3)


def test_the_side_of_a_map_is_chosen_by_the_team_that_did_not_pick_it(store: Store) -> None:
    found = history.build(store, US)
    assert found is not None
    assert {s.map: (s.chosen, s.given) for s in found.sides} == {
        "ascent": (of(0, 0), of(0, 1)),
        "bind": (of(1, 1), of(0, 0)),
    }
