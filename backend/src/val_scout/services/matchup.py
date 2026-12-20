# Spot centres in centimetres are used at export only (export/near.py) and never stored.

from typing import TYPE_CHECKING

from val_scout.core.callouts import near
from val_scout.core.evidence import Share
from val_scout.schemas.enums import Feature
from val_scout.schemas.habits import HabitsOut
from val_scout.schemas.maps import UtilityLayer
from val_scout.schemas.matchup import (
    CellDiff,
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
# a team's stored utility layer on the requested map
type Layer = Callable[[str], object]


def counters(
    map_name: str, spots: list[tuple[Spot, Point]], near: list[list[NearCast]] | None
) -> list[Counter]:
    return [
        Counter(
            map=map_name,
            spot_cell=s.cell,
            ability=s.ability,
            clear_with=near[i] if near else [],
            hit=s.rounds,
            check=s.check,
        )
        for i, (s, _) in enumerate(spots)
    ]


def side(overview: OverviewOut, op: OperatorOut | None) -> MatchupSide:
    summary = (
        OperatorSummary(
            hold=held_both(op.hold),
            main_holder=op.main_holder,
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
        )
        for h in team.habits
        if (h.key, h.side) in theirs
    ]


# both teams' any-cast rounds per cell and side; a side one team never cast in is 0 of its rounds
def difference(map_name: str, them: UtilityLayer | None, us: UtilityLayer | None) -> list[CellDiff]:
    if them is None or us is None:
        return []
    theirs = {(a.cell, a.side): a.rounds for a in them.cells_any}
    ours = {(a.cell, a.side): a.rounds for a in us.cells_any}
    totals = {
        (who, a.side): a.rounds.total
        for who, layer in ((0, them), (1, us))
        for a in layer.cells_any
    }
    out = [
        CellDiff(
            cell=cell,
            callout=near(map_name, cell) or "",
            side=side,
            them=theirs.get((cell, side)) or Share(count=0, total=totals.get((0, side), 0)),
            us=ours.get((cell, side)) or Share(count=0, total=totals.get((1, side), 0)),
        )
        for cell, side in theirs.keys() | ours.keys()
    ]
    return sorted(out, key=lambda d: (-(d.them.count + d.us.count), d.cell, d.side))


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


def from_answers(
    get: Get, team: str, opponent: str, layer: Layer | None = None, map_name: str | None = None
) -> MatchupOut | None:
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
        difference=_difference(layer, team, opponent, map_name),
    )


def _difference(
    layer: Layer | None, team: str, opponent: str, map_name: str | None
) -> list[CellDiff]:
    if layer is None or map_name is None:
        return []
    found = [layer(t) for t in (team, opponent)]
    return difference(map_name, *(UtilityLayer.model_validate(x) if x else None for x in found))
