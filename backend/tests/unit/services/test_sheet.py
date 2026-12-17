from support.spots import spot
from val_scout.core.evidence import Evidence, Rate
from val_scout.schemas.enums import HabitKey, HabitStrength, Side, Unit
from val_scout.schemas.habits import Habit, HabitsOut
from val_scout.schemas.overview import BuyResults, MapRecord, OverviewOut
from val_scout.schemas.veto import VetoMap, VetoOut
from val_scout.services import sheet
from val_scout.services.overview import buy_view
from val_scout.services.spots import picks


def r(x: int, n: int, unit: Unit = Unit.series) -> Rate:
    return Rate(x=x, n=n, unit=unit)


def test_the_pool_is_the_veto_pool_the_team_played() -> None:
    maps = [MapRecord(map=m, maps=r(1, 2, Unit.maps), rounds=r(5, 9)) for m in ("a", "b", "c")]
    overview = OverviewOut(
        evidence=Evidence.history,
        record=None,
        economy=[],
        maps=maps,
        rounds=27,
        maps_played=6,
        sides=[],
        buys=BuyResults(team=buy_view({}, {}, team=True), opponents=buy_view({}, {}, team=False)),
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
        pool=["c", "a", "z"],  # `z` was never played: not on the sheet
    )
    assert sheet.pool(overview, veto) == ["a", "c"]
    assert sheet.pool(overview, None) == ["a", "b", "c"]


# a default is a setup: most of its casts before 20 s
def test_defaults_are_the_busiest_setups() -> None:
    late = spot(9, 20, 30).model_copy(update={"early": r(1, 20, Unit.casts)})
    found = [spot(1, 4, 9), late, spot(2, 8, 9, Side.attacker), spot(3, 6, 9), spot(4, 5, 9)]
    assert [s.cell for s in picks.defaults(found)] == [2, 3, 4]


def habit(key: HabitKey, *, repeats: bool) -> Habit:
    return Habit(
        key=key,
        side=None,
        rate=r(1, 2, Unit.rounds),
        league=r(1, 2, Unit.rounds),
        shrunk=0.5,
        strength=HabitStrength.none,
        seen=r(1, 2, Unit.maps),
        evidence=Evidence.repeats if repeats else Evidence.history,
        test=f"habit.{key}",
        comp=None,
    )


# the page carries the /habits rows as they are: same fields, same evidence and test key
def test_the_page_carries_the_habit_rows_unchanged() -> None:
    pistol, post = habit(HabitKey.pistol, repeats=False), habit(HabitKey.post_plant, repeats=True)
    habits = HabitsOut(habits=[pistol, post, habit(HabitKey.pace, repeats=True)])
    out = sheet.compose({"bind": (habits, None)}, None, None, [])
    page = out.maps[0]
    assert (page.pistol, page.post_plant, page.comp) == (pistol, post, None)
    top = habit(HabitKey.comp, repeats=False).model_copy(update={"comp": ["jett", "omen"]})
    habits = HabitsOut(habits=[pistol, post, top])
    assert sheet.compose({"bind": (habits, None)}, None, None, []).maps[0].comp == top
