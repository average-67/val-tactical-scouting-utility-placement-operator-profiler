from datetime import timedelta
from typing import TYPE_CHECKING, Any

import pytest

from support.world import START, WON, Side, World
from val_scout.core.numbers.evidence import Share
from val_scout.schemas.enums import BuyKind, RoundEnd
from val_scout.schemas.enums import Side as Playing
from val_scout.services.matches.slices import Slice
from val_scout.services.rounds import overview

if TYPE_CHECKING:
    from support.world import Open
    from val_scout.dao.store import Store
    from val_scout.schemas.rounds.overview import OverviewOut

LOST = "2222221111112222222"


def share(count: int, total: int) -> Share:
    return Share(count=count, total=total)


def league() -> World:
    world = World()
    maps = [("ascent", LOST), ("bind", WON), ("haven", WON)]
    for number, (name, won) in enumerate(maps, 1):
        when = START + timedelta(hours=number)
        ours = Side("a", buys={2: "eco", 3: "half"}, guns={(4, 0): "operator"})
        shared: dict[str, Any] = {"map_name": name, "number": number, "series": "one"}
        world.game(ours, Side("b", buys={3: "eco"}), won=won, when=when, **shared)
    world.veto("one", ("ban", "a", "lotus"), ("pick", "b", "ascent"), ("pick", "a", "bind"))
    world.cast(4, 9.0, ("a", 1), "flashpoint", game=2)
    world.kill(4, 10.0, ("a", 0), ("b", 0), game=2)
    world.cast(5, 9.0, ("a", 0), "flashpoint", game=2)
    world.kill(5, 10.0, ("b", 0), ("a", 0), game=2)
    world.game(Side("c"), Side("d"), won=WON + "2" * 6 + "121211", when=START - timedelta(days=9))
    return world


@pytest.fixture(scope="module")
def data(store: Open) -> Store:
    return store(league())


@pytest.fixture(scope="module")
def ours(data: Store) -> OverviewOut:
    return overview.build(data, Slice("a", "all")) or pytest.fail("no overview")


def test_the_record_counts_series_maps_and_rounds(ours: OverviewOut) -> None:
    assert (ours.record, ours.rounds) == (share(1, 1), 57)
    assert {m.map: (m.maps, m.rounds, m.detail) for m in ours.maps} == {
        "ascent": (share(0, 1), share(6, 19), 1),
        "bind": (share(1, 1), share(13, 19), 1),
        "haven": (share(1, 1), share(13, 19), 1),
    }
    assert {s.side: s.rounds for s in ours.sides} == {
        Playing.attacker: share(6 + 6 + 6, 36),
        Playing.defender: share(0 + 7 + 7, 21),
    }


def test_the_economy_is_the_round_win_rate_per_buy(ours: OverviewOut) -> None:
    won = {b.buy: b.won for b in ours.economy}
    assert won[BuyKind.pistol] == share(4, 6)
    assert won[BuyKind.eco] == won[BuyKind.half] == share(2, 3)
    assert sum(w.total for w in won.values()) == 57
    versus = {(v.buy, v.against): v.won for v in ours.buy_vs}
    assert versus[BuyKind.half, BuyKind.eco] == share(2, 3)
    assert versus[BuyKind.eco, BuyKind.full] == share(2, 3)


def test_the_pistol_chain_follows_the_pistol_round(ours: OverviewOut) -> None:
    chain = ours.pistol
    assert (chain.pistol, chain.conversion, chain.bonus) == (share(4, 6), share(4, 4), share(4, 4))


def test_between_maps_counts_the_pick_after_a_lost_map_and_the_half_lead(ours: OverviewOut) -> None:
    after = [(n.map, n.rate) for n in ours.between_maps.after_lost_map_pick]
    assert after == [("bind", share(1, 1))]
    assert ours.between_maps.half_lead_held == share(0, 0)


def test_a_flash_counts_for_the_duel_of_a_team_mate_only(ours: OverviewOut) -> None:
    assert ours.duels.with_flash == share(1, 1)
    assert ours.duels.without_flash == share(0, 1)


def test_the_ends_of_rounds_and_overtime(data: Store, ours: OverviewOut) -> None:
    ends = {(e.side, e.won, e.ended): e.rounds for e in ours.endings}
    assert ends[Playing.attacker, True, RoundEnd.elimination] == share(18, 18)
    assert ours.overtime == share(0, 0)
    theirs = overview.build(data, Slice("c", "all"))
    assert theirs is not None
    assert theirs.overtime == share(1, 1)


def test_a_team_without_games_has_no_overview(data: Store) -> None:
    assert overview.build(data, Slice("nobody", "all")) is None
