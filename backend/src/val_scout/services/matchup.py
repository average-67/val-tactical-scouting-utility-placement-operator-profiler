# Spot centres in centimetres are used at export only (export/near.py) and never stored.

from typing import TYPE_CHECKING

from val_scout.core.evidence import Evidence
from val_scout.schemas.enums import Feature
from val_scout.schemas.habits import HabitsOut
from val_scout.schemas.matchup import (
    Counter,
    CountersOut,
    HabitDiff,
    MatchupOut,
    MatchupSide,
    NearCast,
    OperatorSummary,
)
from val_scout.schemas.operator import OperatorOut
from val_scout.schemas.overview import OverviewOut
from val_scout.services.operator.holds import held_both

if TYPE_CHECKING:
    from collections.abc import Callable

    from val_scout.core.points import Point
    from val_scout.schemas.spots import Spot

type Get = Callable[[Feature, str, str | None], object]


def counters(
    map_name: str, spots: list[tuple[Spot, Point]], near: list[list[NearCast]] | None
) -> list[Counter]:
    return [
        Counter(
            evidence=Evidence.estimated,
            map=map_name,
            spot_cell=s.cell,
            ability=s.ability,
            near=near[i] if near else [],
            hit=s.rounds,
        )
        for i, (s, _) in enumerate(spots)
    ]


def side(overview: OverviewOut, op: OperatorOut | None) -> MatchupSide:
    summary = (
        OperatorSummary(
            hold=held_both(op.hold),
            main_holder=op.main_holder,
            holder_evidence=op.holder_evidence,
            holder_test=op.holder_test,
        )
        if op
        else None
    )
    return MatchupSide(maps=overview.maps, operator=summary)


def habit_diffs(team: HabitsOut, opponent: HabitsOut) -> list[HabitDiff]:
    theirs = {(h.key, h.side): h.rate for h in opponent.habits}
    return [
        HabitDiff(
            key=h.key,
            side=h.side,
            team=h.rate,
            opponent=theirs[h.key, h.side],
            evidence=h.evidence,
            test=h.test,
        )
        for h in team.habits
        if (h.key, h.side) in theirs
    ]


def with_near(base: CountersOut | None, pair: CountersOut | None) -> list[Counter]:
    found = {(c.map, c.spot_cell, c.ability): c for c in pair.counters} if pair else {}
    return [found.get((c.map, c.spot_cell, c.ability), c) for c in base.counters] if base else []


def _side(get: Get, team: str) -> tuple[MatchupSide, HabitsOut] | None:
    overview, habits = get(Feature.overview, team, None), get(Feature.habits, team, None)
    if overview is None or habits is None:
        return None
    op = get(Feature.operator, team, None)
    found = side(
        OverviewOut.model_validate(overview), OperatorOut.model_validate(op) if op else None
    )
    return found, HabitsOut.model_validate(habits)


def from_answers(get: Get, team: str, opponent: str) -> MatchupOut | None:
    mine, theirs = _side(get, team), _side(get, opponent)
    if mine is None or theirs is None:
        return None
    base, pair = get(Feature.counters, team, None), get(Feature.matchup, team, opponent)
    return MatchupOut(
        team=mine[0],
        opponent=theirs[0],
        habits=habit_diffs(mine[1], theirs[1]),
        counters=with_near(
            CountersOut.model_validate(base) if base else None,
            CountersOut.model_validate(pair) if pair else None,
        ),
    )
