# Spot centres in centimetres are used at export only (export/near.py) and never stored.

from typing import TYPE_CHECKING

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


# per cell the row with most rounds (ties: side, ability), as its rounds over the side's rounds
def _top_by_cell(layer: UtilityLayer) -> tuple[dict[int, tuple[Share, str]], int]:
    at = {
        c: layer.columns.index(c) for c in ("cell", "side", "ability", "callout", "rounds", "total")
    }
    best: dict[int, tuple[tuple[int, int, str], Share, str]] = {}
    for r in layer.rows:
        rank = (-r[at["rounds"]], r[at["side"]], layer.names["ability"][r[at["ability"]]])
        found = best.get(r[at["cell"]])
        if found is None or rank < found[0]:
            share = Share(count=r[at["rounds"]], total=r[at["total"]])
            best[r[at["cell"]]] = (rank, share, layer.names["callout"][r[at["callout"]]])
    totals = max((r[at["total"]] for r in layer.rows), default=0)
    return {cell: (share, name) for cell, (_, share, name) in best.items()}, totals


def difference(them: UtilityLayer | None, us: UtilityLayer | None) -> list[CellDiff]:
    if them is None or us is None:
        return []
    (theirs, their_total), (ours, our_total) = _top_by_cell(them), _top_by_cell(us)
    out = []
    for cell in theirs.keys() | ours.keys():
        t, u = theirs.get(cell), ours.get(cell)
        out.append(
            CellDiff(
                cell=cell,
                callout=(t or u or ("", ""))[1],
                them=t[0] if t else Share(count=0, total=their_total),
                us=u[0] if u else Share(count=0, total=our_total),
            )
        )
    return sorted(out, key=lambda d: (-(d.them.count + d.us.count), d.cell))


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
    get: Get, team: str, opponent: str, layer: Layer | None = None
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
        difference=_difference(layer, team, opponent),
    )


def _difference(layer: Layer | None, team: str, opponent: str) -> list[CellDiff]:
    if layer is None:
        return []
    found = [layer(t) for t in (team, opponent)]
    return difference(*(UtilityLayer.model_validate(x) if x else None for x in found))
