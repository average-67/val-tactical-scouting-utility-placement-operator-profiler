# B9: one team against its next opponent in a window: both teams' maps and Operator, their habits
# side by side, and counters (the team's busiest defense spots with the opponent's own attack casts
# near them).
#
# The export stores only what belongs to the pair: per team and window its counter spots
# (`Feature.counters`), and per pair the counters the opponent cast near (`Feature.matchup`, only
# when there are any). The rest is put together at request time from each team's stored answers.
# The spot centres in centimetres are used at export only (export/near.py) and never stored.

from typing import TYPE_CHECKING

from val_scout.core.evidence import THIN, Rate
from val_scout.schemas.enums import Feature, Unit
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

if TYPE_CHECKING:
    from collections.abc import Callable

    from val_scout.schemas.spots import Spot

type Point = tuple[float, float]
# a stored answer of the request's window by feature, team and opponent; None when none is stored
type Get = Callable[[Feature, str, str | None], object]
COUNTERS = 3  # defense spots per map


# the team's busiest defense spots with a sample of 8+ rounds, each with its centre; one per cell
# and ability, the key a pair's near casts are matched by
def counter_spots(located: list[tuple[Spot, Point]]) -> list[tuple[Spot, Point]]:
    found = [(s, at) for s, at in located if s.side == "defender" and s.rounds.n >= THIN]
    found.sort(key=lambda p: (-p[0].rounds.x, p[0].cell, p[0].ability))
    seen: set[tuple[int, str]] = set()
    out = []
    for s, at in found:
        if (s.cell, s.ability) not in seen:
            seen.add((s.cell, s.ability))
            out.append((s, at))
    return out[:COUNTERS]


def counters(
    map_name: str, spots: list[tuple[Spot, Point]], near: list[list[NearCast]] | None
) -> list[Counter]:
    return [
        Counter(
            map=map_name,
            spot_cell=s.cell,
            ability=s.ability,
            near=near[i] if near else [],
            hit=s.rounds,
        )
        for i, (s, _) in enumerate(spots)
    ]


def summary(op: OperatorOut | None) -> OperatorSummary | None:
    if op is None:
        return None
    a, d = op.hold.attacker, op.hold.defender
    return OperatorSummary(
        hold=Rate(x=a.x + d.x, n=a.n + d.n, unit=Unit.rounds), main_holder=op.main_holder
    )


def side(overview: OverviewOut, op: OperatorOut | None) -> MatchupSide:
    return MatchupSide(maps=overview.maps, operator=summary(op))


def habit_diffs(team: HabitsOut, opponent: HabitsOut) -> list[HabitDiff]:
    theirs = {(h.key, h.side): h.rate for h in opponent.habits}
    return [
        HabitDiff(
            key=h.key,
            side=h.side,
            team=h.rate,
            opponent=theirs[h.key, h.side],
            repeats=h.repeats,
        )
        for h in team.habits
        if (h.key, h.side) in theirs
    ]


# the team's counter spots, each with the pair's near casts where the export stored some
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


# the matchup from the stored answers; None when either team has nothing stored in the window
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
