from support.spots import spot
from val_scout.core.evidence import Share
from val_scout.schemas.enums import HabitKey, Side
from val_scout.schemas.habits import Habit, HabitsOut
from val_scout.schemas.overview import BetweenMaps, FlashDuels, MapRecord, NextMap, OverviewOut
from val_scout.schemas.review import ReviewLine, ReviewOut, StoredReview
from val_scout.schemas.spots import SpotsOut
from val_scout.schemas.veto import VetoMap, VetoOut
from val_scout.services import sheet
from val_scout.services.overview import buy_chain
from val_scout.services.spots import picks


def r(x: int, n: int) -> Share:
    return Share(count=x, total=n)


def test_the_pool_is_the_veto_pool_the_team_played() -> None:
    maps = [MapRecord(map=m, maps=r(1, 2), rounds=r(5, 9), detail=2) for m in ("a", "b", "c")]
    overview = OverviewOut(
        record=None,
        economy=[],
        buy_mix=[],
        buy_vs=[],
        buy_style=[],
        maps=maps,
        rounds=27,
        maps_played=6,
        sides=[],
        pistol=buy_chain({}),
        between_maps=BetweenMaps(after_lost_map_pick=[], half_lead_held=Share(count=0, total=0)),
        duels=FlashDuels(with_flash=Share(count=0, total=0), without_flash=Share(count=0, total=0)),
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
        pool=["c", "a", "z"],  # `z` was never played: not on the sheet
    )
    assert sheet.pool(overview, veto) == ["a", "c"]
    assert sheet.pool(overview, None) == ["a", "b", "c"]


# a default is a setup: most of its casts before 20 s
def test_defaults_are_the_busiest_setups() -> None:
    late = spot(9, 20, 30).model_copy(update={"early": r(1, 20)})
    found = [spot(1, 4, 9), late, spot(2, 8, 9, Side.attacker), spot(3, 6, 9), spot(4, 5, 9)]
    assert [s.cell for s in picks.defaults(found)] == [2, 3, 4]


def habit(key: HabitKey) -> Habit:
    return Habit(
        key=key,
        side=None,
        rate=r(1, 2),
        league=r(1, 2),
        comp=None,
    )


# the page carries the /habits rows as they are: same fields, same evidence and test key
def test_the_page_carries_the_habit_rows_unchanged() -> None:
    pistol, post = habit(HabitKey.pistol), habit(HabitKey.post_plant)
    habits = HabitsOut(habits=[pistol, post, habit(HabitKey.pace)])
    out = sheet.compose({"bind": (habits, None)}, None, None, [])
    page = out.maps[0]
    assert (page.pistol, page.post_plant, page.comp) == (pistol, post, None)
    top = habit(HabitKey.comp).model_copy(update={"comp": ["jett", "omen"]})
    habits = HabitsOut(habits=[pistol, post, top])
    assert sheet.compose({"bind": (habits, None)}, None, None, []).maps[0].comp == top


# the findings: plain lines with their count and total, left out without their answer
def test_findings_say_what_the_team_did() -> None:
    found = [spot(1, 4, 9), spot(2, 8, 9)]
    spots = SpotsOut.model_construct(spots=found, abilities=[])
    line = ReviewLine(
        map="bind",
        side=Side.defender,
        ability="trap",
        cell=1,
        callout=None,
        history=r(1, 2),
        held=True,
        league=r(0, 1),
    )
    review = StoredReview(
        series=[
            ReviewOut(
                key="k", date="2026-01-01", opponent="b", held=r(1, 1), league=r(0, 1), lines=[line]
            )
        ]
    )
    overview = OverviewOut.model_construct(
        between_maps=BetweenMaps(
            after_lost_map_pick=[NextMap(map="bind", rate=r(2, 3))],
            half_lead_held=r(0, 0),
        )
    )
    got = sheet.findings("bind", spots, sheet.Stored(overview, review=review))
    assert [(f.label, f.rate.count, f.rate.total) for f in got] == [
        ("Most used utility area: cell 2", 8, 9),
        ("Sheet lines that held in later series", 1, 1),
        ("Picked after a lost map", 2, 3),
        ("Setup: cypher trap at cell 2", 8, 9),
        ("Setup: cypher trap at cell 1", 4, 9),
    ]
    assert sheet.findings("bind", None, sheet.Stored()) == []
