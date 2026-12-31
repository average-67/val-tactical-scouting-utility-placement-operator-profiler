from typing import TYPE_CHECKING

import pytest

from support.world import Side, World
from val_scout.core.numbers.evidence import Share
from val_scout.schemas.enums import HabitKey
from val_scout.schemas.enums import Side as Playing
from val_scout.services.matches.slices import Slice, games_in, league, league_pairs, own
from val_scout.services.operator import holds
from val_scout.services.rounds import habits, spike
from val_scout.services.veto import protect

if TYPE_CHECKING:
    from support.world import Open
    from val_scout.dao.store import Store

HELD = {(2, 0): "operator"}


def round_robin() -> World:
    world = World()
    pairs = [("a", "b"), ("b", "c"), ("c", "a"), ("c", "d"), ("d", "b")]
    for number, (one, two) in enumerate(pairs):
        event = "Cup 2026" if number < 3 else "Masters Toronto 2026"
        world.game(Side(one, guns=HELD), Side(two), series=f"{one}{two}", event=event)
        world.spike(1, 20.0, (one, 0), (0.3, 0.4))
        world.kill(1, 10.0, (one, 0), (two, 0))
        world.veto(f"{one}{two}", ("ban", one, "bind"), ("ban", two, "haven"))
    return world


@pytest.fixture(scope="module")
def data(store: Open) -> Store:
    return store(round_robin())


@pytest.mark.parametrize("team", list("abcd"))
@pytest.mark.parametrize("window", ["all", "cup-2026", "2026"])
@pytest.mark.parametrize("opponent", [None, "b"])
def test_the_league_is_every_other_team_in_the_games_the_team_did_not_play(
    data: Store, team: str, window: str, opponent: str | None
) -> None:
    s = Slice(team, window, None, opponent)
    if team == opponent:
        return
    pairs = league_pairs(data, s)
    assert all(team not in {t for g, t in pairs if g == game} for game, _ in pairs)
    counted = league(data, habits.counts, s)
    expected = type(counted)()
    for pair in pairs:
        expected.update(habits.counts(data).get(pair, {}))
    assert counted == +expected


def test_an_opponent_keeps_the_games_against_it(data: Store) -> None:
    s = Slice("a", "all", None, "b")
    assert [g.teams for g in games_in(data, s)] == [("a", "b")]
    assert {team for _, team in league_pairs(data, s)} == {"c", "d"}


def test_the_figures_of_the_league_leave_the_teams_games_out(data: Store) -> None:
    s = Slice("a", "all")
    pace = next(
        h
        for h in habits.build(data, s).habits
        if h.key == HabitKey.pace and h.side == Playing.attacker
    )
    assert (pace.rate, pace.league) == (Share(count=1, total=1), Share(count=3, total=3))
    held = holds.build(data, s)
    assert held is not None
    assert held.league_hold.attacker == Share(count=3, total=3 * 12 + 3 * 7)
    plants = spike.build(data, s)
    assert plants is not None
    assert plants.maps[0].sides[0].league.count == 3
    bans = protect.first_bans(data)
    assert len(bans) == 5


def test_own_counts_the_games_of_the_slice(data: Store) -> None:
    whole = own(data, habits.counts, Slice("b", "all"))
    each = [own(data, habits.counts, Slice("b", w)) for w in ("cup-2026", "masters-toronto-2026")]
    assert whole == each[0] + each[1]
