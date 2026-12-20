from val_scout.schemas.maps import Frame, UtilityLayer
from val_scout.services import matchup

COLUMNS = ["cell", "side", "ability", "callout", "rounds", "total", "count"]


def _layer(rows: list[list[int]]) -> UtilityLayer:
    return UtilityLayer(
        grid=20,
        frame=Frame(image="lotus", grid=20),
        columns=COLUMNS,
        rows=rows,
        names={"side": ["attacker", "defender"], "ability": ["a", "b"], "callout": ["A site", "B"]},
        window="all",
    )


def test_difference_puts_both_shares_per_cell_without_a_verdict() -> None:
    them = _layer([[5, 0, 0, 0, 6, 10, 9], [5, 0, 1, 0, 3, 10, 4], [7, 1, 0, 1, 2, 8, 2]])
    us = _layer([[5, 0, 0, 0, 1, 12, 1], [9, 0, 1, 1, 4, 12, 4]])
    out = matchup.difference(them, us)
    assert [(d.cell, d.callout) for d in out] == [(5, "A site"), (9, "B"), (7, "B")]
    first = out[0]
    assert (first.them.count, first.them.total, first.us.count, first.us.total) == (6, 10, 1, 12)
    # a cell only one team casts in: the other is 0 of its side's rounds
    assert (out[1].them.count, out[1].them.total) == (0, 10)
    assert (out[2].us.count, out[2].us.total) == (0, 12)


def test_difference_is_empty_when_a_layer_is_missing() -> None:
    assert matchup.difference(None, _layer([])) == []
    assert matchup.difference(_layer([]), None) == []
