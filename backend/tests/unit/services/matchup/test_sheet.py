from typing import Any

from support.spots import spot
from val_scout.core.numbers.evidence import Share
from val_scout.schemas.enums import Side
from val_scout.schemas.map.spots import SpotsOut
from val_scout.schemas.rounds.habits import HabitsOut
from val_scout.schemas.rounds.overview import BetweenMaps, MapRecord, NextMap, OverviewOut
from val_scout.schemas.veto import VetoMap, VetoOut
from val_scout.services.matchup import sheet
from val_scout.services.spots import picks


def r(x: int, n: int) -> Share:
    return Share(count=x, total=n)


def test_the_pool_is_the_veto_pool_the_team_played() -> None:
    maps = [MapRecord(map=m, maps=r(1, 2), rounds=r(5, 9), detail=2) for m in ("a", "b", "c")]
    overview = OverviewOut.model_construct(maps=maps)
    veto = VetoOut(
        maps=[
            VetoMap(map="b", bans=r(3, 4), picks=r(0, 4), first_bans=r(2, 4), decider=r(0, 4)),
            VetoMap(map="c", bans=r(2, 4), picks=r(1, 4), first_bans=r(0, 4), decider=r(0, 4)),
        ],
        after=[],
        usual=[],
        pool=["c", "a", "z"],
    )
    assert sheet.pool(overview, veto) == ["a", "c"]
    assert sheet.pool(overview, None) == ["a", "b", "c"]


def test_defaults_are_the_busiest_setups() -> None:
    late = spot(9, 20, 30).model_copy(update={"early": r(1, 20)})
    found = [spot(1, 4, 9), late, spot(2, 8, 9, Side.attacker), spot(3, 6, 9), spot(4, 5, 9)]
    assert [s.cell for s in picks.defaults(found)] == [2, 3, 4]


def on_map(**found: Any) -> sheet.OnMap:
    between = BetweenMaps(
        after_lost_map_pick=[NextMap(map="bind", rate=r(2, 3))], half_lead_held=r(0, 0)
    )
    return sheet.OnMap(
        name=found.get("name", "bind"),
        overview=OverviewOut.model_construct(between_maps=between),
        habits=HabitsOut(habits=[]),
        timing=None,
        utility=None,
        spots=found.get("spots"),
        held=found.get("held", r(0, 0)),
    )


def test_findings_say_what_the_team_did() -> None:
    spots = SpotsOut.model_construct(spots=[spot(1, 4, 9), spot(2, 8, 9)], abilities=[])
    got = sheet.findings(on_map(spots=spots, held=r(1, 1)))
    assert [(f.label, f.rate.count, f.rate.total) for f in got] == [
        ("Most used utility area: cell 2", 8, 9),
        ("Sheet lines that held in later series", 1, 1),
        ("Picked after a lost map", 2, 3),
        ("Setup: cypher trap at cell 2", 8, 9),
        ("Setup: cypher trap at cell 1", 4, 9),
    ]
    assert sheet.findings(on_map(name="haven")) == []
