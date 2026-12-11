import pytest

from val_scout.core.counters import (
    ECO_WIN_SHARE,
    FIRST_BAN_SHARE,
    MIN_ROUNDS,
    MIN_SERIES,
    OPERATOR_AGENT_SHARE,
    OPERATOR_HOLD_SHARE,
    SPOT_SHARE,
)
from val_scout.core.evidence import Rate
from val_scout.core.floor import MIN_GAMES
from val_scout.schemas.counters import Suggestion
from val_scout.schemas.enums import BuyKind, CounterRule, Feature, Side, SpotHabit, Unit
from val_scout.schemas.maps import Frame
from val_scout.schemas.operator import AgentHold, BySide, OperatorOut
from val_scout.schemas.overview import BuyRecord, OverviewOut
from val_scout.schemas.spots import Spot, SpotsOut
from val_scout.schemas.veto import VetoMap, VetoOut
from val_scout.services import counters


def rate(x: int, n: int, unit: Unit = Unit.rounds, *, hidden: bool = False) -> Rate:
    return Rate(x=x, n=n, unit=unit, hidden=hidden)


def operator_out(hold: Rate, held: Rate | None = None, defender: Rate | None = None) -> OperatorOut:
    return OperatorOut(
        hold=BySide(attacker=hold, defender=defender or rate(0, 0, hidden=True)),
        by_buy={},
        main_holder=None,
        changes_hands=rate(0, 0, Unit.maps),
        pickups=rate(0, 0),
        pickups_precise=rate(0, 0),
        won_with=rate(0, 0),
        won_without=rate(0, 0),
        opening_duels=rate(0, 0),
        league_opening_duels=rate(0, 0),
        by_map=[],
        by_agent=[] if held is None else [AgentHold(agent="jett", held=held)],
    )


def spot_out(rounds: Rate, maps: Rate | None = None, league: Rate | None = None) -> SpotsOut:
    return SpotsOut(
        grid=1,
        frame=Frame(image="val-catalog:test", grid=1),
        spots=[
            Spot(
                cell=0,
                side=Side.attacker,
                ability="recon-bolt",
                agent="sova",
                rounds=rounds,
                league=league if league is not None else rate(0, 10),
                maps=maps if maps is not None else rate(MIN_GAMES, MIN_GAMES, Unit.maps),
                early=rate(0, 0),
                habit=SpotHabit.seen,
                players=[],
                median_t=None,
                timed=rate(0, 0, Unit.casts),
            )
        ],
        abilities=[],
    )


def veto_out(first_bans: Rate) -> VetoOut:
    return VetoOut(
        maps=[
            VetoMap(
                map="Ascent",
                bans=rate(0, first_bans.n, Unit.series),
                picks=rate(0, first_bans.n, Unit.series),
                first_bans=first_bans,
                decider=rate(0, first_bans.n, Unit.series),
            )
        ],
        after=[],
        usual=[],
        thin=True,
    )


def overview_out(won: Rate) -> OverviewOut:
    return OverviewOut(
        record=None,
        maps=[],
        economy=[BuyRecord(buy=BuyKind.eco, won=won, loadout_from=None, loadout_below=None)],
        rounds=won.n,
        maps_played=0,
    )


@pytest.mark.parametrize(
    ("evidence", "expected"),
    [
        (rate(3, 10), 0),
        (rate(4, 10), 1),
        (rate(0, 0, hidden=True), 0),
        (rate(MIN_ROUNDS - 1, MIN_ROUNDS - 1), 0),
    ],
)
def test_operator_hold_threshold_cases(evidence: Rate, expected: int) -> None:
    found = counters.operator_rules(operator_out(evidence))

    assert len(found) == expected
    if expected:
        assert found == [
            Suggestion(
                rule=CounterRule.operator_hold,
                side=Side.attacker,
                map=None,
                subject=None,
                evidence=evidence,
                threshold=OPERATOR_HOLD_SHARE,
            )
        ]


def test_operator_hold_includes_both_sides() -> None:
    out = operator_out(rate(4, 10), defender=rate(4, 10))

    assert [suggestion.side for suggestion in counters.operator_rules(out)] == [
        Side.attacker,
        Side.defender,
    ]


@pytest.mark.parametrize(
    ("evidence", "expected"),
    [
        (rate(4, 10), 0),
        (rate(5, 10), 1),
        (rate(0, 0, hidden=True), 0),
        (rate(MIN_ROUNDS - 1, MIN_ROUNDS - 1), 0),
    ],
)
def test_operator_agent_threshold_cases(evidence: Rate, expected: int) -> None:
    found = counters.operator_rules(operator_out(rate(0, 10), evidence))

    assert len(found) == expected
    if expected:
        assert found == [
            Suggestion(
                rule=CounterRule.operator_agent,
                side=None,
                map=None,
                subject="jett",
                evidence=evidence,
                threshold=OPERATOR_AGENT_SHARE,
            )
        ]


@pytest.mark.parametrize(
    ("evidence", "maps", "expected"),
    [
        (rate(5, 10), rate(MIN_GAMES, MIN_GAMES, Unit.maps), 0),
        (rate(6, 10), rate(MIN_GAMES, MIN_GAMES, Unit.maps), 1),
        (rate(0, 0, hidden=True), rate(MIN_GAMES, MIN_GAMES, Unit.maps), 0),
        (
            rate(MIN_ROUNDS - 1, MIN_ROUNDS - 1),
            rate(MIN_GAMES, MIN_GAMES, Unit.maps),
            0,
        ),
        (rate(6, 10), rate(MIN_GAMES - 1, MIN_GAMES, Unit.maps), 0),
    ],
)
def test_spot_threshold_cases(evidence: Rate, maps: Rate, expected: int) -> None:
    found = counters.spot_rules("Ascent", spot_out(evidence, maps))

    assert len(found) == expected
    if expected:
        assert found == [
            Suggestion(
                rule=CounterRule.spot,
                side=Side.attacker,
                map="Ascent",
                subject="recon-bolt",
                evidence=evidence,
                threshold=SPOT_SHARE,
            )
        ]


@pytest.mark.parametrize(
    ("evidence", "expected"),
    [
        (rate(1, MIN_SERIES, Unit.series), 0),
        (rate(2, MIN_SERIES, Unit.series), 1),
        (rate(0, 0, Unit.series, hidden=True), 0),
        (rate(MIN_SERIES - 1, MIN_SERIES - 1, Unit.series), 0),
    ],
)
def test_first_ban_threshold_cases(evidence: Rate, expected: int) -> None:
    found = counters.veto_rules(veto_out(evidence))

    assert len(found) == expected
    if expected:
        assert found == [
            Suggestion(
                rule=CounterRule.first_ban,
                side=None,
                map=None,
                subject="Ascent",
                evidence=evidence,
                threshold=FIRST_BAN_SHARE,
            )
        ]


@pytest.mark.parametrize(
    ("evidence", "expected"),
    [
        (rate(2, 10), 0),
        (rate(3, 10), 1),
        (rate(0, 0, hidden=True), 0),
        (rate(MIN_ROUNDS - 1, MIN_ROUNDS - 1), 0),
    ],
)
def test_eco_win_threshold_cases(evidence: Rate, expected: int) -> None:
    found = counters.buy_rules(overview_out(evidence))

    assert len(found) == expected
    if expected:
        assert found == [
            Suggestion(
                rule=CounterRule.eco_threat,
                side=None,
                map=None,
                subject="eco",
                evidence=evidence,
                threshold=ECO_WIN_SHARE,
            )
        ]


def test_compose_orders_by_share_then_rule_map_and_subject() -> None:
    found = [
        Suggestion(
            rule=CounterRule.first_ban,
            side=None,
            map="Ascent",
            subject="Split",
            evidence=rate(2, 4, Unit.series),
            threshold=FIRST_BAN_SHARE,
        ),
        Suggestion(
            rule=CounterRule.spot,
            side=Side.attacker,
            map="Lotus",
            subject="recon-bolt",
            evidence=rate(7, 10),
            threshold=SPOT_SHARE,
        ),
        Suggestion(
            rule=CounterRule.first_ban,
            side=None,
            map=None,
            subject="Haven",
            evidence=rate(2, 4, Unit.series),
            threshold=FIRST_BAN_SHARE,
        ),
        Suggestion(
            rule=CounterRule.eco_threat,
            side=None,
            map=None,
            subject="eco",
            evidence=rate(5, 10),
            threshold=ECO_WIN_SHARE,
        ),
        Suggestion(
            rule=CounterRule.first_ban,
            side=None,
            map="Ascent",
            subject="Bind",
            evidence=rate(2, 4, Unit.series),
            threshold=FIRST_BAN_SHARE,
        ),
    ]

    composed = counters.compose(found)

    assert [(s.rule, s.map, s.subject) for s in composed] == [
        (CounterRule.spot, "Lotus", "recon-bolt"),
        (CounterRule.eco_threat, None, "eco"),
        (CounterRule.first_ban, None, "Haven"),
        (CounterRule.first_ban, "Ascent", "Bind"),
        (CounterRule.first_ban, "Ascent", "Split"),
    ]


def _read(stored: dict[tuple[Feature, str | None], object]):  # noqa: ANN202
    seen: list[tuple[Feature, str | None]] = []

    def read(feature: Feature, map_name: str | None) -> object:
        seen.append((feature, map_name))
        return stored.get((feature, map_name))

    return read, seen


def test_from_answers_needs_the_overview() -> None:
    read, _ = _read({(Feature.operator, None): operator_out(rate(8, 10)).model_dump()})
    assert counters.from_answers(read, ["lotus"], "all") is None


def test_from_answers_reads_only_the_stored_answers_and_skips_the_missing() -> None:
    stored: dict[tuple[Feature, str | None], object] = {
        (Feature.overview, None): overview_out(rate(3, 8)).model_dump(),
        (Feature.spots, "lotus"): spot_out(rate(6, 8)).model_dump(),
    }
    read, seen = _read(stored)
    out = counters.from_answers(read, ["lotus", "bind"], "meta")
    assert out is not None
    assert out.window == "meta"
    assert [(s.rule, s.map) for s in out.suggestions] == [
        (CounterRule.spot, "lotus"),
        (CounterRule.eco_threat, None),
    ]
    assert {f for f, _ in seen} == {Feature.overview, Feature.operator, Feature.veto, Feature.spots}
    assert (Feature.spots, "bind") in seen


@pytest.mark.parametrize(
    ("league", "expected"),
    [
        (rate(5, 10), 1),  # exactly 10 points above
        (rate(6, 10), 0),  # same as the league: every team does it
        (rate(0, 0, hidden=True), 0),
        (rate(0, 0), 0),  # no league sample
    ],
)
def test_a_spot_must_stand_above_the_league(league: Rate, expected: int) -> None:
    assert len(counters.spot_rules("Ascent", spot_out(rate(6, 10), league=league))) == expected
