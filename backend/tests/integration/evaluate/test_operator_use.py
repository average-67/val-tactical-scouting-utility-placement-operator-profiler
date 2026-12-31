from datetime import timedelta
from typing import TYPE_CHECKING

from support.world import START, Side, World
from val_scout.core.numbers.evidence import Share
from val_scout.evaluate.players.operator_use import OperatorUse
from val_scout.schemas.enums import AccuracyKind

if TYPE_CHECKING:
    from support.world import Open


def test_buys_and_changing_hands_are_counted_from_later_series_only(store: Open) -> None:
    world = World()
    one = {(number, 0): "operator" for number in range(2, 12)}
    two = one | {(number, 1): "operator" for number in range(2, 5)}
    for event, day, guns in (("A", 1, one), ("B", 40, two)):
        for i in range(5):
            when = START + timedelta(days=day + i)
            world.game(Side("t", guns=guns), Side("o"), event=event, when=when)
    notes = {n.key: n for n in OperatorUse().run(store(world))}
    hands = notes[AccuracyKind.operator_possession_shift]
    assert (hands.hit, hands.teams) == (Share(count=5, total=5), 1)
    buys = notes[AccuracyKind.operator_hold_by_buy]
    assert buys.hit is not None
    assert buys.hit.count == 8 * 10
    assert buys.maps == 8
