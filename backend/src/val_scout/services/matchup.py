# Spot centres in centimetres are used at export only (export/near.py) and never stored.

from typing import TYPE_CHECKING

from val_scout.core.callouts import near
from val_scout.core.evidence import Share
from val_scout.schemas.enums import Feature, Side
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
    from val_scout.schemas.operator import BySide
    from val_scout.schemas.spots import Spot

type Get = Callable[[Feature, str, str | None], object]
type OnMap = Callable[[Feature, str], object]  # the team's answer on the matchup's map


def counters(
    map_name: str, spots: list[tuple[Spot, Point]], near_casts: list[list[NearCast]] | None
) -> list[Counter]:
    return [
        Counter(
            map=map_name,
            spot_cell=s.cell,
            ability=s.ability,
            clear_with=near_casts[i] if near_casts else [],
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


# both teams' any-cast rounds per cell and side; a side one team never cast in is 0 of its rounds.
# The layer has no total for such a side: `played` is each team's rounds per side on the map
def difference(
    map_name: str,
    team: UtilityLayer | None,
    opponent: UtilityLayer | None,
    played: tuple[BySide | None, BySide | None] = (None, None),
) -> list[CellDiff]:
    if team is None or opponent is None:
        return []
    mine = {(a.cell, a.side): a.rounds for a in team.cells_any}
    theirs = {(a.cell, a.side): a.rounds for a in opponent.cells_any}
    totals = {
        (who, a.side): a.rounds.total
        for who, layer in ((0, team), (1, opponent))
        for a in layer.cells_any
    }
    for who, sides in enumerate(played):
        if sides:
            totals.update({(who, s): getattr(sides, s).total for s in Side})
    out = [
        CellDiff(
            cell=cell,
            callout=near(map_name, cell) or "",
            side=side_name,
            team=mine.get((cell, side_name)) or Share(count=0, total=totals.get((0, side_name), 0)),
            opponent=theirs.get((cell, side_name))
            or Share(count=0, total=totals.get((1, side_name), 0)),
        )
        for cell, side_name in mine.keys() | theirs.keys()
    ]
    return sorted(out, key=lambda d: (-(d.team.count + d.opponent.count), d.cell, d.side))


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
    get: Get, team: str, opponent: str, on_map: OnMap | None = None, map_name: str | None = None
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
        difference=_difference(on_map, team, opponent, map_name),
    )


def _difference(
    on_map: OnMap | None, team: str, opponent: str, map_name: str | None
) -> list[CellDiff]:
    if on_map is None or map_name is None:
        return []
    layers, played = [], []
    for t in (team, opponent):
        layer, op = on_map(Feature.maps_utility, t), on_map(Feature.operator, t)
        layers.append(UtilityLayer.model_validate(layer) if layer else None)
        # the Operator hold is counted over every round of each side
        played.append(OperatorOut.model_validate(op).hold if op else None)
    return difference(map_name, *layers, (played[0], played[1]))
