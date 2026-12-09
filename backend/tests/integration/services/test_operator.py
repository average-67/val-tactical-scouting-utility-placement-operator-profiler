from collections import Counter
from typing import TYPE_CHECKING

from support.build_db import OSCAR, TANGO
from val_scout.core.evidence import Rate
from val_scout.schemas.enums import BuyKind, Unit
from val_scout.services import operator

if TYPE_CHECKING:
    import pytest
    from sqlalchemy import Connection


def xn(r: Rate) -> tuple[int, int]:
    return r.x, r.n


def test_operator_rounds_per_side_buy_and_map(league: Connection) -> None:
    out = operator.build(league, TANGO, "all")
    assert out is not None
    # three kept maps: Bee holds it in round 2 (attack), Ace in round 4 (defense), both lost
    assert (xn(out.hold.attacker), xn(out.hold.defender)) == ((3, 6), (3, 6))
    assert {b: xn(r) for b, r in out.by_buy.items()} == {
        BuyKind.pistol: (0, 3),
        BuyKind.eco: (0, 0),
        BuyKind.half: (0, 3),
        BuyKind.full: (6, 6),
    }
    assert (xn(out.won_with), xn(out.won_without)) == ((0, 6), (6, 6))
    assert [(m.map, xn(m.hold)) for m in out.by_map] == [("lotus", (6, 12))]


def test_operator_holders_and_first_duels(league: Connection) -> None:
    out = operator.build(league, TANGO, "cup-2025")
    assert out is not None
    assert out.main_holder == "Ace"  # 3 rounds each: ties by handle
    assert xn(out.changes_hands) == (3, 3)  # two holders on every kept map
    assert xn(out.opening_duels) == (0, 3)  # Dot kills the holder Bee first in round 2
    assert xn(out.league_opening_duels) == (0, 0)  # Oscar never holds it


def test_a_team_without_an_operator_has_no_holder(league: Connection) -> None:
    out = operator.build(league, OSCAR, "all")
    assert out is not None
    assert (out.main_holder, xn(out.changes_hands), xn(out.hold.attacker)) == (None, (0, 0), (0, 6))
    assert xn(out.league_opening_duels) == (0, 3)  # Tango's holders
    assert operator.build(league, TANGO, "nope") is None


# a holder change over one map is that map: hidden, 0 of 0, not a plain zero
def test_changes_hands_over_one_map_is_hidden(
    league: Connection, monkeypatch: pytest.MonkeyPatch
) -> None:
    held = {(TANGO, "all"): (Counter({"p1": 3}), Counter({True: 1}))}
    monkeypatch.setattr(operator, "holders", lambda _conn: held)
    out = operator.build(league, TANGO, "all")
    assert out is not None
    assert out.changes_hands == Rate(x=0, n=0, unit=Unit.maps, hidden=True)


# a holder with under 2 kept maps is not on the players answer, so never named
def test_a_holder_under_the_player_floor_is_not_named(
    league: Connection, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(operator, "pools", lambda _conn: {})
    out = operator.build(league, TANGO, "cup-2025")
    assert out is not None
    assert out.main_holder is None
