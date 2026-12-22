from val_scout.core.evidence import Share
from val_scout.schemas.enums import Side, WindowKind
from val_scout.schemas.maps import AnyCell, Frame, UtilityLayer
from val_scout.schemas.operator import BySide
from val_scout.schemas.window import Window
from val_scout.services import matchup


def _layer(cells: list[tuple[int, Side, int, int]]) -> UtilityLayer:
    return UtilityLayer(
        grid=20,
        frame=Frame(image="lotus", grid=20),
        columns=["cell", "side", "count"],
        rows=[],
        names={"side": ["attacker", "defender"]},
        window=Window(key="all", kind=WindowKind.all),
        games=1,
        cells_any=[AnyCell(cell=c, side=s, rounds=Share(count=n, total=t)) for c, s, n, t in cells],
    )


def test_difference_is_the_same_question_for_both_teams() -> None:
    them = _layer([(5, Side.attacker, 6, 10), (7, Side.defender, 2, 8)])
    us = _layer([(5, Side.attacker, 1, 12), (9, Side.attacker, 4, 12)])
    out = matchup.difference("lotus", them, us)
    assert [(d.cell, d.side) for d in out] == [(5, "attacker"), (9, "attacker"), (7, "defender")]
    assert (out[0].team, out[0].opponent) == (Share(count=6, total=10), Share(count=1, total=12))
    # a cell only one team used: 0 of the other team's rounds on that side
    assert out[1].team == Share(count=0, total=10)
    assert out[2].opponent == Share(count=0, total=0)  # no rounds per side given
    # `us` never cast on defense: still 0 of the rounds it played there
    sides = BySide(attacker=Share(count=0, total=12), defender=Share(count=1, total=11))
    out = matchup.difference("lotus", them, us, (None, sides))
    assert out[2].opponent == Share(count=0, total=11)


def test_difference_is_empty_when_a_layer_is_missing() -> None:
    assert matchup.difference("lotus", None, _layer([])) == []
    assert matchup.difference("lotus", _layer([]), None) == []
