from datetime import timedelta
from typing import TYPE_CHECKING

import pytest

from support.world import START, WON, Side, World
from val_scout.core.numbers.evidence import Share
from val_scout.schemas.enums import CounterRule
from val_scout.services.matches.slices import Slice
from val_scout.services.veto import history as veto
from val_scout.services.veto import protect

if TYPE_CHECKING:
    from support.world import Open
    from val_scout.dao.store import Store
    from val_scout.schemas.veto import VetoOut

LOST = WON.translate({49: 50, 50: 49})


def share(count: int, total: int) -> Share:
    return Share(count=count, total=total)


def league() -> World:
    world = World()
    for number in range(5):
        name, when = f"s{number}", START + timedelta(days=number)
        won = WON if number else LOST
        world.game(Side("a"), Side("b"), series=name, when=when, won=won)
        world.game(Side("b"), Side("a"), series=name, number=2, when=when, map_name="bind", won=won)
        world.veto(
            name,
            ("ban", "a", "haven" if number else "lotus"),
            ("ban", "b", "ascent" if number == 4 else "split"),
            ("pick", "a", "ascent"),
            ("pick", "b", "bind"),
            ("decider", None, "pearl"),
        )
    for step, side in enumerate(("attacker", "defender", "defender"), 6):
        world.add("vetoes", series=step - 5, step=step, action="pick", team="a", map="ascent")
        world.rows["vetoes"][-1] |= {"side_by": "b" if step < 8 else "a", "side": side}
    world.game(Side("c"), Side("d"), series="other")
    world.veto("other", ("ban", "c", "haven"), ("ban", "d", "bind"))
    return world


@pytest.fixture(scope="module")
def data(store: Open) -> Store:
    return store(league())


@pytest.fixture(scope="module")
def ours(data: Store) -> VetoOut:
    return veto.build(data, Slice("a", "all")) or pytest.fail("no veto")


def test_bans_and_picks_are_counted_over_the_series(ours: VetoOut) -> None:
    maps = {m.map: m for m in ours.maps}
    assert (maps["haven"].bans, maps["haven"].first_bans) == (share(4, 5), share(4, 5))
    assert (maps["ascent"].picks, maps["pearl"].decider) == (share(5, 5), share(5, 5))
    assert ours.pool == ["ascent", "bind", "haven", "pearl"]
    assert [(u.action, u.subject, u.rate) for u in ours.usual] == [
        ("ban", "haven", share(4, 5)),
        ("pick", "ascent", share(5, 5)),
    ]


def test_the_board_counts_both_teams(ours: VetoOut) -> None:
    board = {b.map: (b.picked, b.left) for b in ours.board}
    assert board["bind"] == (share(5, 5), share(0, 5))
    assert board["pearl"] == (share(0, 5), share(5, 5))


def test_the_side_is_the_one_the_team_starts_on(ours: VetoOut) -> None:
    [side] = ours.sides
    assert (side.map, side.chosen, side.given) == ("ascent", share(0, 1), share(1, 2))


def test_the_maps_to_protect_against_a_first_ban(data: Store) -> None:
    found = protect.build(data, Slice("a", "all"))
    assert found is not None
    picks = {s.why: (s.subject, s.rate, s.league) for s in found.suggestions}
    assert picks == {
        CounterRule.best_win_rate: ("ascent", share(1, 5), share(0, 2)),
        CounterRule.most_played: ("ascent", share(1, 5), share(0, 2)),
    }


def test_a_team_without_a_veto_has_no_answer(store: Open) -> None:
    world = World()
    world.game(Side("a"), Side("b"))
    data = store(world)
    assert veto.build(data, Slice("a", "all")) is None
    assert protect.build(data, Slice("a", "all")) is None
