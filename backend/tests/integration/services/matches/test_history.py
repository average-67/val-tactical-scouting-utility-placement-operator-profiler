from datetime import timedelta
from typing import TYPE_CHECKING

import pytest

from support.world import START, WON, Side, World
from val_scout.core.numbers.evidence import Share
from val_scout.dao.reads.games import games
from val_scout.schemas.enums import RoundEnd
from val_scout.services.matches import history
from val_scout.services.matches.slices import Slice
from val_scout.services.rounds import round_strip

if TYPE_CHECKING:
    from support.world import Open
    from val_scout.dao.store import Store

LOST = WON.translate({49: 50, 50: 49})
S = Slice("a", "all")


def share(count: int, total: int) -> Share:
    return Share(count=count, total=total)


@pytest.fixture(scope="module")
def data(store: Open) -> Store:
    world = World(untracked={"ghost"})
    world.game(Side("a"), Side("b"), series="drawn")
    world.game(Side("a"), Side("b"), series="drawn", number=2, won=LOST, when=START)
    world.game(Side("a"), Side("ghost"), series="unknown")
    world.game(Side("b"), Side("a"), series="again", when=START + timedelta(hours=9))
    world.cast(1, 4.0, ("a", 1), "recon-bolt")
    world.cast(1, 5.0, ("a", 1), "recon-bolt")
    return store(world)


def test_a_drawn_series_is_not_in_the_record(data: Store) -> None:
    found = history.build(data, S)
    assert found is not None
    assert [(m.key, m.won, m.score) for m in found.matches] == [
        ("2026-01-10-a-b-2", False, share(0, 1)),
        ("2026-01-10-a-b", None, share(1, 2)),
    ]
    assert found.record == share(1, 3)


def test_series_against_an_untracked_team_are_not_listed(data: Store) -> None:
    keys = history.series_keys(data).values()
    assert not [key for key in keys if "ghost" in key]


def test_a_map_lists_its_most_used_utility(data: Store) -> None:
    found = history.build(data, S)
    assert found is not None
    [used] = found.matches[0].games[0].utility
    assert (used.ability, used.agent, used.casts, used.rounds) == (
        "recon-bolt",
        "sova",
        2,
        share(1, 19),
    )


def test_a_chance_reads_earlier_days_only(store: Open, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(round_strip, "ROUND_CELL_MIN", 1)
    monkeypatch.setattr(round_strip, "ROUND_SIDE_MIN", 1)
    world = World()
    world.game(Side("a"), Side("b"))
    world.game(Side("a"), Side("b"), won=LOST)
    data = store(world)
    first, second = (round_strip.strip(data, g, "a") for g in games(data))
    assert {r.chance_before for r in first} == {None}
    assert second[0].chance_before == round(100 * (1 + 10 * 6 / 19) / 12, 1)
    assert second[0].ended == RoundEnd.elimination
    turning = [r for r in second if r.turning]
    assert len(turning) == 3
    assert all((r.winner_chance_before or 100) < 50 for r in turning)
