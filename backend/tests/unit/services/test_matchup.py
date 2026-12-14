from support.spots import spot
from val_scout.core.evidence import Evidence, Rate
from val_scout.core.points import Point
from val_scout.schemas.enums import Side, Unit
from val_scout.schemas.matchup import CountersOut, NearCast
from val_scout.schemas.operator import BySide, OperatorOut
from val_scout.schemas.overview import OverviewOut
from val_scout.services import matchup
from val_scout.services.spots import picks


# a counter's rate is the spot's rounds: under 8 it is a lead, not a pattern, and is left out
def test_matchup_withholds_thin_counters() -> None:
    located = [
        (spot(1, 7, 7), Point(0.0, 0.0)),  # thin
        (spot(2, 3, 8), Point(0.0, 0.0)),
        (spot(3, 6, 8, Side.attacker), Point(0.0, 0.0)),  # an attack spot is no defense counter
        (spot(4, 5, 9), Point(0.0, 0.0)),
        (spot(5, 5, 10, ability="orb"), Point(0.0, 0.0)),
        (spot(6, 1, 30), Point(0.0, 0.0)),  # the fourth: 3 per map
    ]
    found = picks.counter_spots(located)
    assert [s.cell for s, _ in found] == [4, 5, 2]
    assert all(c.hit.n >= 8 for c in matchup.counters("lotus", found, None))


# the team's counter spots each take the pair's near casts by map, cell and ability
def test_with_near_keeps_every_counter_and_fills_the_pairs() -> None:
    found = picks.counter_spots(
        [(spot(1, 9, 9), Point(0.0, 0.0)), (spot(2, 8, 9), Point(0.0, 0.0))]
    )
    base = CountersOut(counters=matchup.counters("lotus", found, None))
    flash = [NearCast(ability="flash", count=Rate(x=8, n=20, unit=Unit.casts))]
    pair = CountersOut(counters=matchup.counters("lotus", found[1:], [flash]))
    assert [c.clear_with for c in matchup.with_near(base, pair)] == [[], flash]
    assert matchup.with_near(base, None) == base.counters
    assert matchup.with_near(None, pair) == []


def test_operator_summary_hides_total_when_a_side_is_hidden() -> None:
    op = OperatorOut(
        hold=BySide(
            attacker=Rate(x=3, n=10, unit=Unit.rounds),
            defender=Rate(x=0, n=0, unit=Unit.rounds, hidden=True),
        ),
        by_buy={},
        main_holder=None,
        changes_hands=Rate(x=0, n=0, unit=Unit.maps),
        pickups=Rate(x=0, n=0, unit=Unit.rounds),
        pickups_precise=Rate(x=0, n=0, unit=Unit.rounds),
        won_with=Rate(x=0, n=0, unit=Unit.rounds),
        won_without=Rate(x=0, n=0, unit=Unit.rounds),
        opening_duels=Rate(x=0, n=0, unit=Unit.rounds),
        league_opening_duels=Rate(x=0, n=0, unit=Unit.rounds),
        by_map=[],
    )

    overview = OverviewOut(
        evidence=Evidence.history,
        record=None,
        economy=[],
        maps=[],
        rounds=0,
        maps_played=0,
        sides=[],
    )
    summary = matchup.side(overview, op).operator

    assert summary is not None
    assert summary.hold == Rate(x=0, n=0, unit=Unit.rounds, hidden=True)
