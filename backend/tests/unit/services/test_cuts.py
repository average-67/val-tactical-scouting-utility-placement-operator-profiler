import pytest

from support.holders import block
from support.spots import spot
from val_scout.core.errors import InvalidInput, NotFound
from val_scout.core.evidence import Share
from val_scout.schemas.enums import ComboKind, ErrorCode, HabitKey, Side, Weapon, WindowKind
from val_scout.schemas.habits import Habit, HabitsOut
from val_scout.schemas.maps import (
    ComboRow,
    Frame,
    MapLayer,
    SightLine,
    SmokeByRow,
    StackedRow,
    TimeRow,
    UtilityLayer,
)
from val_scout.schemas.money import Credits, Money
from val_scout.schemas.operator import (
    AgentHold,
    BySide,
    MapHold,
    OperatorOut,
    PlayerHold,
    WeaponHeld,
)
from val_scout.schemas.operator_timing import KillAngle, OperatorTimingOut
from val_scout.schemas.spots import AbilityRow, SpotsOut
from val_scout.schemas.window import Window
from val_scout.services import cuts
from val_scout.services.cuts import RowCut

FRAME = Frame(image="val-catalog:x", grid=20)


def out() -> SpotsOut:
    a = spot(1, 6, 9, Side.defender, "trap").model_copy(update={"players": ["ann", "bob"]})
    b = spot(2, 5, 9, Side.attacker, "smoke").model_copy(update={"agent": "omen", "owner": "cid"})
    return SpotsOut(grid=20, frame=FRAME, metre=0.008, spots=[a, b], abilities=[])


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


def test_kind_and_role_cuts_keep_rows_and_need_the_stored_columns() -> None:
    walls = layer().model_copy(
        update={"names": {"side": ["attacker", "defender"], "ability": ["blaze", "trapwire"]}}
    )
    assert [r[0] for r in cuts.layer(walls, RowCut(kind="wall"), abilities=None).rows] == [1, 3]
    got = cuts.layer(
        walls, RowCut(role="controller"), abilities={"blaze": "phoenix", "trapwire": "cypher"}
    )
    assert got.rows == []
    got = cuts.layer(
        walls, RowCut(role="sentinel"), abilities={"blaze": "phoenix", "trapwire": "cypher"}
    )
    assert [r[0] for r in got.rows] == [2]
    with pytest.raises(InvalidInput):
        cuts.layer(walls, RowCut(role="sentinel"), abilities=None)


def test_the_timing_windows_are_defense_rows() -> None:
    timing = OperatorTimingOut.model_construct(
        windows=[1], league=[2], layer=layer(), kills=layer(), league_sight_lines=[], angles=[]
    )
    got = cuts.timing(timing, RowCut(side=Side.attacker))
    assert (got.windows, got.league) == ([], [])
    assert [r[0] for r in got.layer.rows] == [1]
    assert cuts.timing(timing, RowCut(side=Side.defender)).windows == [1]


def holder(x: int) -> dict:
    return block(x, 6) | {
        "hold": BySide(attacker=Share(count=x, total=3), defender=Share(count=0, total=3))
    }


def holders() -> OperatorOut:
    zero = Share(count=0, total=0)
    return OperatorOut(
        hold=BySide(attacker=Share(count=5, total=9), defender=zero),
        by_buy={},
        main_holder="ann",
        changes_hands=Share(count=1, total=2),
        pickups=zero,
        won_with=Share(count=2, total=6),
        won_without=Share(count=4, total=6),
        opening_duels=zero,
        league_opening_duels=zero,
        gun_buys=None,
        league_hold=BySide(attacker=zero, defender=zero),
        league_gun_buys=BySide(attacker=zero, defender=zero),
        league_won_with=zero,
        league_won_without=zero,
        by_map=[MapHold(map="lotus", hold=zero, changes_hands=zero)],
        by_agent=[AgentHold(agent="jett", **holder(3))],
        by_player=[PlayerHold(player="ann", **holder(3)), PlayerHold(player="bob", **holder(2))],
        weapons=[WeaponHeld(weapon=Weapon.operator, held=zero, league=zero)],
    )


def test_a_player_cut_makes_the_whole_page_his() -> None:
    got = cuts.operator(holders(), RowCut(player="bob"))
    assert [p.player for p in got.by_player] == ["bob"]
    assert (got.hold, got.won_with) == (got.by_player[0].hold, got.by_player[0].won_with)
    assert (got.main_holder, got.by_agent, got.by_map, got.weapons) == ("bob", [], [], [])
    assert (got.changes_hands, got.pickups, got.gun_buys) == (None, None, None)
    assert got.league_opening_duels == holders().league_opening_duels


def test_an_agent_cut_makes_the_whole_page_his_agent() -> None:
    got = cuts.operator(holders(), RowCut(agent="jett"))
    assert (got.hold, got.by_player, got.main_holder) == (got.by_agent[0].hold, [], None)


def test_a_holder_cut_counts_the_holders_maps() -> None:
    assert cuts.operator(holders(), RowCut(player="bob")).by_player[0].maps.count == 2


def test_a_side_cut_empties_the_ability_table_which_has_no_side() -> None:
    row = AbilityRow.model_construct(ability="trap", agent="cypher", top_player="ann")
    found = out().model_copy(update={"abilities": [row]})
    assert cuts.spots(found, RowCut(side=Side.defender)).abilities == []
    assert cuts.spots(found, RowCut(agent="cypher")).abilities == [row]


def test_no_holder_cut_changes_nothing() -> None:
    assert cuts.operator(holders(), RowCut()) == holders()


def test_a_holder_cut_is_refused_where_it_is_not_stored_or_not_alone() -> None:
    with pytest.raises(InvalidInput):
        cuts.operator(holders(), RowCut(player="ann"), Weapon.odin)
    with pytest.raises(InvalidInput):
        cuts.operator(holders(), RowCut(player="ann", agent="jett"))
    with pytest.raises(NotFound):
        cuts.operator(holders(), RowCut(player="nobody"))


def test_a_habits_side_cut_drops_what_has_no_side_or_the_other_one() -> None:
    def habit(key: HabitKey, side: Side | None) -> Habit:
        zero = Share(count=0, total=0)
        return Habit(
            key=key,
            side=side,
            rate=zero,
            league=zero,
            comp=None,
        )

    empty = Credits(by_round=[])
    money = [
        Money(side=side, maps=1, rounds=0, maps_by_round=[], gear=empty, left=empty, leagues=[])
        for side in (None, *Side)
    ]
    found = HabitsOut(
        habits=[
            habit(HabitKey.pace, Side.attacker),
            habit(HabitKey.pace, Side.defender),
            habit(HabitKey.pistol, None),
        ],
        money=money,
    )
    got = cuts.habits(found, RowCut(side=Side.defender))
    assert [(h.key, h.side) for h in got.habits] == [(HabitKey.pace, Side.defender)]
    assert [m.side for m in got.money] == [Side.defender]
    assert cuts.habits(found, RowCut()) == found


def test_a_side_or_kind_cut_narrows_the_stacked_rows_and_a_cast_cut_empties_them() -> None:
    stack = [
        StackedRow(
            side=Side.defender,
            area="B Site",
            kind="placeable",
            rounds=Share(count=3, total=9),
            abilities=["trapwire"],
        ),
        StackedRow(
            side=Side.attacker,
            area="B Site",
            kind="smoke",
            rounds=Share(count=2, total=9),
            abilities=["dark-cover"],
        ),
    ]
    found = UtilityLayer(
        grid=20,
        frame=Frame(image="val-catalog:x", grid=20),
        columns=["cell", "side", "ability", "count"],
        rows=[],
        names={"side": ["attacker", "defender"], "ability": []},
        stacked=stack,
        stacked_rounds=Share(count=4, total=9),
    )
    assert cuts.layer(found, RowCut(side=Side.defender), None).stacked_rounds.count == 4
    assert cuts.layer(found, RowCut(side=Side.attacker), None).stacked_rounds.total == 0
    assert cuts.layer(found, RowCut(side=Side.defender), None).stacked == stack[:1]
    assert cuts.layer(found, RowCut(kind="smoke"), None).stacked == stack[1:]
    assert cuts.layer(found, RowCut(ability="x"), None).stacked == []


def test_the_times_narrow_by_kind_and_the_smoke_marks_and_combos_need_the_whole_layer() -> None:
    zero = Share(count=0, total=9)
    found = UtilityLayer(
        grid=20,
        frame=Frame(image="val-catalog:x", grid=20),
        columns=["cell", "side", "ability", "count"],
        rows=[],
        names={"side": ["attacker", "defender"], "ability": []},
        by_time=[
            TimeRow(start=0, end=5, kind="flash", rounds_with=zero),
            TimeRow(start=0, end=5, kind="smoke", rounds_with=zero),
        ],
        smoke_by=[SmokeByRow(by_s=10, rounds=zero)],
        combos=[ComboRow(combo=ComboKind.flash_wall, rounds=zero)],
    )
    assert len(cuts.layer(found, RowCut(), None).by_time) == 2
    assert len(cuts.layer(found, RowCut(), None).combos) == 1
    by_kind = cuts.layer(found, RowCut(kind="smoke"), None)
    assert [t.kind for t in by_kind.by_time] == ["smoke"]
    assert (by_kind.smoke_by, by_kind.combos) == ([], [])
    for cut in (RowCut(side=Side.defender), RowCut(agent="jett"), RowCut(role="duelist")):
        emptied = cuts.layer(found, cut, {})
        assert (emptied.by_time, emptied.smoke_by, emptied.combos) == ([], [], [])


def test_a_side_cut_narrows_the_kills_and_sight_lines_of_the_timing_page() -> None:
    both = MapLayer(
        grid=20,
        frame=FRAME,
        columns=["cell", "side", "count"],
        rows=[[1, 0, 2], [2, 1, 3]],
        names={"side": ["attacker", "defender"]},
    )
    lines = [
        SightLine(
            weapon="operator",
            side=s,
            cell=1,
            callout="",
            bearing=0,
            spread=8,
            reach=0.1,
            kills=Share(count=3, total=3),
            series=2,
            agent="",
            player="",
        )
        for s in Side
    ]
    kills = Share(count=3, total=3)
    found = OperatorTimingOut(
        window=Window(key="all", kind=WindowKind.all),
        games=1,
        windows=[],
        league=[],
        layer=both,
        kills=both,
        league_sight_lines=lines,
        angles=[KillAngle(side=s, from_cell=1, to_cell=2, kills=kills, series=2) for s in Side],
    )
    cut = cuts.timing(found, RowCut(side=Side.attacker))
    assert cut.kills.rows == [[1, 0, 2]]
    assert [x.side for x in cut.league_sight_lines] == [Side.attacker]
    assert [x.side for x in cut.angles] == [Side.attacker]
