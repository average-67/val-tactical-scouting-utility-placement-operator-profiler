from datetime import timedelta
from typing import TYPE_CHECKING

import pytest

from support.world import FIVE, START, Side, World
from val_scout.core.numbers.evidence import Share
from val_scout.services.matches.slices import Slice
from val_scout.services.players import players

if TYPE_CHECKING:
    from support.world import Open, Who
    from val_scout.dao.store import Store
    from val_scout.schemas.players import Player, PlayersOut

VIPER = ("jett", "sova", "viper", "killjoy", "raze")


def share(count: int, total: int) -> Share:
    return Share(count=count, total=total)


def league() -> World:
    world = World()
    operator = {(3, 0): "operator", (4, 0): "operator"}
    world.game(Side("a", guns=operator), Side("b"), series="one")
    world.kill(1, 10.0, ("a", 0), ("b", 0), weapon="classic")
    world.kill(1, 12.0, ("b", 1), ("a", 0))
    world.kill(1, 14.0, ("a", 1), ("b", 1))
    world.kill(3, 9.0, ("a", 0), ("b", 0), weapon="operator")
    world.kill(3, 11.0, ("a", 0), ("b", 1), weapon=None)
    world.kill(4, 9.0, ("b", 0), ("a", 0))
    world.cast(3, 5.0, ("a", 1), "recon-bolt")
    world.add(
        "unused_abilities", game=1, round=3, team="a", player=101, ability="recon-bolt", unused=2
    )
    world.add("assists", game=1, team="a", killer=100, assister=101, kills=2, detail=True)
    world.game(Side("a", VIPER), Side("b"), series="one", number=2, map_name="bind")
    world.game(Side("a", VIPER, seats=(0, 1, 5, 3, 4)), Side("c"), detail=False)
    world.game(Side("b", guns={(5, 0): "operator"}), Side("c"), when=START - timedelta(days=1))
    world.kill(5, 9.0, ("c", 0), ("b", 0))
    return world


@pytest.fixture(scope="module")
def data(store: Open) -> Store:
    return store(league())


@pytest.fixture(scope="module")
def ours(data: Store) -> PlayersOut:
    return players.build(data, Slice("a", "all")) or pytest.fail("no players")


def _player(found: PlayersOut, name: str) -> Player:
    return next(p for p in found.players if p.name == name)


def test_the_line_up_is_the_five_of_the_newest_map(ours: PlayersOut) -> None:
    assert [(p.name, p.played) for p in ours.players] == [
        ("a-0", share(3, 3)),
        ("a-1", share(3, 3)),
        ("a-3", share(3, 3)),
        ("a-4", share(3, 3)),
        ("a-5", share(1, 3)),
    ]


def test_rounds_and_totals_count_every_map(ours: PlayersOut) -> None:
    ace = _player(ours, "a-0")
    assert (ace.totals.maps, ace.totals.kills, ace.totals.deaths) == (3, 3, 2)
    assert (ace.totals.rounds, ace.totals.survived) == (57, share(55, 57))
    assert [m.rounds.count for m in ace.totals.multikills] == [1, 0, 0, 0]
    assert {(w.weapon, w.kills) for w in ace.weapon_kills} == {
        ("classic", share(1, 3)),
        ("operator", share(1, 3)),
        ("ability", share(1, 3)),
    }
    assert [(a.killer, a.assister, a.kills) for a in ours.assists] == [("a-0", "a-1", share(2, 3))]


def test_an_agent_counts_every_map_with_or_without_round_detail(ours: PlayersOut) -> None:
    for player in ours.players:
        assert sum(a.won.total for a in player.agents) == player.totals.maps
        assert sum(a.kills for a in player.agents) == player.totals.kills
    late = _player(ours, "a-5")
    assert late.fights is None
    assert (late.totals.rounds, late.totals.survived) == (19, share(19, 19))
    assert [(m.map, m.won.total, m.agent, m.site) for m in late.maps] == [
        ("ascent", 1, "viper", None)
    ]
    assert [(a.games, a.won.total) for a in late.agents] == [(share(1, 1), 1)]


def test_the_operator_survival_stands_beside_the_other_teams(ours: PlayersOut) -> None:
    ace = _player(ours, "a-0")
    assert (ace.operator_survival, ace.league_operator_survival) == (share(1, 2), share(0, 1))
    assert _player(ours, "a-1").operator_survival is None


def test_a_player_has_fights_guns_and_trades(ours: PlayersOut) -> None:
    ace = _player(ours, "a-0")
    assert ace.fights is not None
    assert [(g.kind, g.weapon, g.rounds) for g in ace.guns] == [
        ("rifle", "vandal", share(32, 32)),
        ("pistol", "classic", share(4, 4)),
        ("sniper", "operator", share(2, 38)),
    ]
    assert [(m.map, m.won.total, m.kills, m.deaths) for m in ace.maps] == [
        ("ascent", 2, 3, 2),
        ("bind", 1, 0, 0),
    ]


def test_utility_counts_what_was_used_and_what_was_left(ours: PlayersOut) -> None:
    use = next(p.utility for p in ours.detail_five if p.name == "a-1")
    assert [(k.kind, k.used, k.unused) for k in use.kinds] == [("recon", 1, 2)]
    assert ours.utility is not None
    assert ours.utility.maps == 2


def test_a_former_player_takes_the_place_of_one_without_round_detail(ours: PlayersOut) -> None:
    assert _player(ours, "a-5").fights is None
    assert [(p.name, p.current) for p in ours.detail_five] == [
        ("a-0", True),
        ("a-1", True),
        ("a-3", True),
        ("a-4", True),
        ("a-2", False),
    ]
    ace = ours.detail_five[0]
    fights = _player(ours, "a-0").fights
    assert fights is not None
    assert (ace.deaths, ace.utility.maps) == (fights.deaths, 2)
    assert {t.teammate for t in ace.trades} <= {p.name for p in ours.detail_five}
    assert ours.earlier == []


def test_the_next_five_come_with_a_map(data: Store, ours: PlayersOut) -> None:
    assert (ours.next_five, ours.next_last) == ([], None)
    found = players.build(data, Slice("a", "all", "ascent"))
    assert found is not None
    assert [n.player for n in found.next_five] == ["a-0", "a-1", "a-3", "a-4", "a-5"]
    assert found.next_five[0].before == share(2, 2)
    assert _player(found, "a-1").agents[0].agent == FIVE[1]


def test_a_team_without_games_has_no_players(data: Store) -> None:
    assert players.build(data, Slice("a", "all", "split")) is None


def test_a_new_player_brings_the_maps_of_the_earlier_team(store: Open) -> None:
    world = World()
    world.game(Side("b"), Side("c"))
    world.cast(3, 5.0, ("b", 1), "recon-bolt")
    world.game(Side("a"), Side("c"), detail=False)
    moved = world.player(("b", 1))
    for row in world.rows["rosters"]:
        if row["player"] == world.player(("a", 1)):
            row["player"] = moved
    found = players.build(store(world), Slice("a", "all"))
    assert found is not None
    assert found.detail_five == []
    [one] = found.earlier
    assert (one.name, one.team, one.agent, one.utility.maps) == ("b-1", "b", FIVE[1], 1)
    assert [(k.kind, k.used) for k in one.utility.kinds] == [("recon", 1)]


def test_the_events_add_up_to_the_record(ours: PlayersOut) -> None:
    ace = _player(ours, "a-0")
    won = sum(m.won.count for m in ace.maps)
    assert [(e.won, e.kills, e.deaths) for e in ace.events] == [(share(won, 3), 3, 2)]
    assert ace.fights
    assert sum(e.rounds for e in ace.events) == ace.fights.rounds
    assert sum(e.damage for e in ace.events) == ace.fights.damage


class Transfer(World):
    def player(self, who: Who) -> int:
        return super().player(("a", 0) if who == ("b", 0) else who)


def test_a_new_player_brings_their_agents_from_the_team_before(store: Open) -> None:
    world = Transfer()
    for day in (3, 2):
        when = START - timedelta(days=day)
        world.game(Side("b"), Side("c"), when=when)
    world.game(Side("a"), Side("c"))
    found = players.build(store(world), Slice("a", "all")) or pytest.fail("no players")
    mover = _player(found, "a-0")
    assert [(a.agent, a.games) for a in mover.before] == [("jett", share(2, 2))]
    assert mover.before_teams == ["b"]
    assert all(not p.before for p in found.players if p is not mover)
