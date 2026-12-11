from support.spots import spot
from val_scout.core.evidence import Rate
from val_scout.schemas.enums import HabitKey, Side, Unit
from val_scout.schemas.habits import Habit, HabitsOut
from val_scout.schemas.maps import Frame
from val_scout.schemas.matchup import MatchupOut
from val_scout.schemas.overview import MapRecord, OverviewOut
from val_scout.schemas.spots import SpotsOut
from val_scout.schemas.veto import VetoMap, VetoOut
from val_scout.services import sheet


def r(x: int, n: int, unit: Unit = Unit.series) -> Rate:
    return Rate(x=x, n=n, unit=unit)


def test_the_pool_leaves_out_a_map_banned_in_most_series() -> None:
    maps = [MapRecord(map=m, maps=r(1, 2, Unit.maps), rounds=r(5, 9)) for m in ("a", "b", "c")]
    overview = OverviewOut(record=None, economy=[], maps=maps, rounds=27, maps_played=6)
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
        seen=r(1, 2, Unit.maps),
        repeats=repeats,
        comp=None,
    )


# a chip per printed figure, with the habit's own repeats flag
def test_chips_tag_each_printed_figure() -> None:
    habits = HabitsOut(
        habits=[
            habit(HabitKey.pistol, repeats=False),
            habit(HabitKey.post_plant, repeats=True),
            habit(HabitKey.pace, repeats=True),  # not printed on the sheet
        ]
    )
    matchup = MatchupOut.model_construct(counters=[])
    out = sheet.compose({"bind": (habits, None)}, None, None, matchup)
    assert [(c.field, c.repeats) for c in out.maps[0].chips] == [
        (HabitKey.pistol, False),
        (HabitKey.post_plant, True),
    ]
