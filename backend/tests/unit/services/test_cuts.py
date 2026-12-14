# A row-subset query keeps stored rows; it never counts anything anew.

import pytest

from support.spots import spot
from val_scout.core.errors import InvalidInput
from val_scout.schemas.enums import ErrorCode, Side
from val_scout.schemas.maps import Frame, MapLayer
from val_scout.schemas.operator_timing import OperatorTimingOut
from val_scout.schemas.spots import SpotsOut
from val_scout.services import cuts
from val_scout.services.cuts import RowCut

FRAME = Frame(image="val-catalog:x", grid=20)


def out() -> SpotsOut:
    a = spot(1, 6, 9, Side.defender, "trap").model_copy(update={"players": ["ann", "bob"]})
    b = spot(2, 5, 9, Side.attacker, "smoke").model_copy(update={"agent": "omen", "owner": "cid"})
    return SpotsOut(grid=20, frame=FRAME, spots=[a, b], abilities=[])


def test_no_cut_changes_nothing() -> None:
    found = out()
    assert cuts.spots(found, RowCut()) == found


@pytest.mark.parametrize(
    ("cut", "cells"),
    [
        (RowCut(side=Side.attacker), [2]),
        (RowCut(agent="cypher"), [1]),
        (RowCut(ability="smoke"), [2]),
        (RowCut(player="bob"), [1]),
        (RowCut(player="cid"), [2]),  # the one owner counts as a player of the spot
        (RowCut(agent="cypher", ability="smoke"), []),
    ],
)
def test_spots_keep_the_rows_every_cut_matches(cut: RowCut, cells: list[int]) -> None:
    assert [s.cell for s in cuts.spots(out(), cut).spots] == cells


def layer() -> MapLayer:
    names = {"side": ["attacker", "defender"], "ability": ["smoke", "trap"]}
    return MapLayer(
        grid=20,
        frame=FRAME,
        columns=["cell", "side", "ability", "count"],
        rows=[[1, 0, 0, 9], [2, 1, 1, 8], [3, 1, 0, 10]],
        names=names,
        u=[0.1, 0.2, 0.3],
        v=[0.4, 0.5, 0.6],
    )


def test_a_layer_keeps_its_rows_with_their_centres() -> None:
    got = cuts.layer(layer(), RowCut(side=Side.defender), abilities=None)
    assert (got.rows, got.u, got.v) == ([[2, 1, 1, 8], [3, 1, 0, 10]], [0.2, 0.3], [0.5, 0.6])
    got = cuts.layer(layer(), RowCut(ability="smoke"), abilities=None)
    assert [r[0] for r in got.rows] == [1, 3]


def test_a_layer_without_an_ability_column_refuses_an_ability_cut() -> None:
    plain = layer().model_copy(update={"columns": ["cell", "side", "count"]})
    with pytest.raises(InvalidInput) as refused:
        cuts.layer(plain, RowCut(ability="smoke"), abilities=None)
    assert (refused.value.code, refused.value.params["field"]) == (
        ErrorCode.invalid_request,
        "ability",
    )


def test_an_agent_cut_keeps_the_abilities_that_agent_casts() -> None:
    got = cuts.layer(layer(), RowCut(agent="omen"), abilities={"smoke": "omen", "trap": "cypher"})
    assert [r[0] for r in got.rows] == [1, 3]


def test_the_cuts_a_route_does_not_store_are_refused() -> None:
    with pytest.raises(InvalidInput) as refused:
        RowCut(player="ann", agent="omen").allow({"agent"})
    assert refused.value.params == {"field": "player", "reason": "not_stored"}
    RowCut(agent="omen").allow({"agent"})


def test_the_timing_windows_are_defense_rows() -> None:
    timing = OperatorTimingOut.model_construct(windows=[1], league=[2], layer=layer())
    got = cuts.timing(timing, RowCut(side=Side.attacker))
    assert (got.windows, got.league) == ([], [])
    assert [r[0] for r in got.layer.rows] == [1]
    assert cuts.timing(timing, RowCut(side=Side.defender)).windows == [1]
