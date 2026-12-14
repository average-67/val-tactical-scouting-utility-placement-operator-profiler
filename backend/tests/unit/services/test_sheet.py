from support.spots import spot
from val_scout.core.evidence import Evidence, Rate
from val_scout.schemas.enums import HabitKey, Side, Strength, Unit
from val_scout.schemas.habits import Habit, HabitsOut
from val_scout.schemas.maps import Frame
from val_scout.schemas.overview import MapRecord, OverviewOut
from val_scout.schemas.spots import SpotsOut
from val_scout.schemas.veto import VetoMap, VetoOut
from val_scout.services import sheet


def r(x: int, n: int, unit: Unit = Unit.series) -> Rate:
    return Rate(x=x, n=n, unit=unit)


def test_the_pool_leaves_out_a_map_banned_in_most_series() -> None:
    maps = [MapRecord(map=m, maps=r(1, 2, Unit.maps), rounds=r(5, 9)) for m in ("a", "b", "c")]
    overview = OverviewOut(
        evidence=Evidence.history, record=None, economy=[], maps=maps, rounds=27, maps_played=6
    )
    veto = VetoOut(
        maps=[
            VetoMap(map="b", bans=r(3, 4), picks=r(0, 4), first_bans=r(2, 4), decider=r(0, 4)),
            VetoMap(
                map="c", bans=r(2, 4), picks=r(1, 4), first_bans=r(0, 4), decider=r(0, 4)
            ),  # half: kept
        ],
        after=[],
        usual=[],
        thin=True,
    )
    assert sheet.pool(overview, veto) == ["a", "c"]
    assert sheet.pool(overview, None) == ["a", "b", "c"]


# a default is a setup: most of its casts before 20 s
def test_defaults_are_the_busiest_setups() -> None:
    late = spot(9, 20, 30).model_copy(update={"early": r(1, 20, Unit.casts)})
    found = [spot(1, 4, 9), late, spot(2, 8, 9, Side.attacker), spot(3, 6, 9), spot(4, 5, 9)]
    out = sheet.defaults(
        SpotsOut(grid=20, frame=Frame(image="val-catalog:x", grid=20), spots=found, abilities=[])
    )
    assert [s.cell for s in out] == [2, 3, 4]
    assert sheet.defaults(None) == []


def habit(key: HabitKey, *, repeats: bool) -> Habit:
    return Habit(
        key=key,
        side=None,
        rate=r(1, 2, Unit.rounds),
        league=r(1, 2, Unit.rounds),
        shrunk=0.5,
        strength=Strength.none,
        seen=r(1, 2, Unit.maps),
        evidence=Evidence.repeats if repeats else Evidence.history,
        test=f"habit.{key}",
        comp=None,
    )


# each printed figure carries its habit's own evidence and test key
def test_figures_carry_the_habits_evidence() -> None:
    habits = HabitsOut(
        habits=[
            habit(HabitKey.pistol, repeats=False),
            habit(HabitKey.post_plant, repeats=True),
            habit(HabitKey.pace, repeats=True),  # not printed on the sheet
        ]
    )
    out = sheet.compose({"bind": (habits, None)}, None, None, [])
    page = out.maps[0]
    assert [(f.evidence, f.test) for f in (page.pistol, page.post_plant)] == [
        (Evidence.history, "habit.pistol"),
        (Evidence.repeats, "habit.post_plant"),
    ]
