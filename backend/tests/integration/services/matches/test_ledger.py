from datetime import timedelta
from typing import TYPE_CHECKING

from support.world import START, Side, World
from val_scout.services.matches import ledger

if TYPE_CHECKING:
    from support.world import Open
    from val_scout.services.matches.ledger import Line

SITE = (0.3, 0.7)


def _world(*, last: int = 4, later: int = 0) -> World:
    world = World()
    for day in range(10):
        when = START + timedelta(days=7 * day)
        world.game(Side("c"), Side("d"), when=when)
        world.cast(1, 3.0, ("c", 1), "recon-bolt", SITE)
    for day in range(5 + later):
        when = START + timedelta(days=80 + 7 * day)
        world.game(Side("a"), Side("b"), when=when, series=f"a{day}")
        for number in range(1, 5 if day < 4 else last + 1):
            world.cast(number, 3.0, ("a", 1), "recon-bolt", SITE)
    return world


def _lines(store: Open, world: World) -> dict[int, list[Line]]:
    found = ledger.lines(store(world))
    return {series: lines for (team, series), lines in found.items() if team == "a"}


def test_a_line_reads_earlier_series_only(store: Open) -> None:
    before, after = _lines(store, _world()), _lines(store, _world(later=2))
    assert len(before) == 2
    for series, lines in before.items():
        assert after[series] == lines


def test_a_line_counts_rounds_and_the_other_teams(store: Open) -> None:
    [line] = list(_lines(store, _world()).values())[-1]
    assert (line.rounds, line.side_rounds, line.held) == (16, 48, True)
    assert (line.league_x, line.league_n) == (10, 24)


def test_the_series_itself_only_says_whether_the_line_held(store: Open) -> None:
    [line] = list(_lines(store, _world(last=0)).values())[-1]
    assert (line.rounds, line.held) == (16, False)
