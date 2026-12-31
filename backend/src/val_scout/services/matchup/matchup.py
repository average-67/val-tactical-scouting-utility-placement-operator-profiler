from collections import Counter as Tally
from typing import TYPE_CHECKING

from val_scout.core.map.callouts import near
from val_scout.core.numbers.evidence import Share
from val_scout.dao.store import kept
from val_scout.schemas.enums import Side, Weapon
from val_scout.schemas.matchup.matchup import (
    CellDiff,
    Counter,
    HabitDiff,
    MatchupOut,
    MatchupSide,
    NearCast,
    OperatorSummary,
)
from val_scout.services.live.answers import HABITS, HOLDS, OVERVIEW, UTILITY
from val_scout.services.matches.slices import Slice, detail_games
from val_scout.services.matchup import rating
from val_scout.services.operator.holds import held_both
from val_scout.services.spots.build import located
from val_scout.services.spots.find import casts_in
from val_scout.services.spots.picks import counter_spots

if TYPE_CHECKING:
    from val_scout.core.map.points import Point
    from val_scout.dao.store import Store
    from val_scout.schemas.map.maps import UtilityLayer
    from val_scout.schemas.rounds.habits import HabitsOut
    from val_scout.services.live.answers import Answers

type AttackCast = tuple[str, float, float]
type CellSide = tuple[int, Side]

NEAR = 800.0
NEAR_MIN_CASTS = 8
NEAR_SHOWN = 3


def _clear_with(casts: list[AttackCast], at: Point) -> list[NearCast]:
    every = Tally(ability for ability, _, _ in casts)
    close = Tally(
        ability for ability, x, y in casts if (x - at.x) ** 2 + (y - at.y) ** 2 < NEAR * NEAR
    )
    found = [
        NearCast(ability=ability, count=Share(count=n, total=every[ability]))
        for ability, n in close.items()
        if n >= NEAR_MIN_CASTS
    ]
    found.sort(key=lambda c: (-c.count.count / c.count.total, -c.count.count, c.ability))
    return found[:NEAR_SHOWN]


def _attack_casts(store: Store, s: Slice) -> list[AttackCast]:
    return [
        (c.ability, c.x, c.y)
        for c in casts_in(store, s.map or "", detail_games(store, s), s.team)
        if c.side == Side.attacker and c.x == c.x
    ]


@kept
def counters(store: Store, window: str, team: str, opponent: str | None = None) -> list[Counter]:
    out = []
    for name in sorted({g.map for g in detail_games(store, Slice(team, window))}):
        casts = _attack_casts(store, Slice(opponent, window, name)) if opponent else []
        out += [
            Counter(
                map=name,
                spot_cell=spot.cell,
                ability=spot.ability,
                clear_with=_clear_with(casts, at),
                hit=spot.rounds,
                check=spot.check,
            )
            for spot, at in counter_spots(located(store, Slice(team, window, name)))
        ]
    return out


def _side(answers: Answers, s: Slice) -> MatchupSide | None:
    overview, held = answers.find(OVERVIEW, s), answers.find(HOLDS[Weapon.operator], s)
    if overview is None:
        return None
    return MatchupSide(
        maps=overview.maps,
        operator=OperatorSummary(hold=held_both(held.hold), main_holder=held.main_holder)
        if held
        else None,
    )


def _habits(team: HabitsOut | None, opponent: HabitsOut | None) -> list[HabitDiff]:
    if team is None or opponent is None:
        return []
    theirs = {(h.key, h.side): h.rate for h in opponent.habits}
    return [
        HabitDiff(key=h.key, side=h.side, team=h.rate, opponent=theirs[h.key, h.side])
        for h in team.habits
        if (h.key, h.side) in theirs
    ]


def _covered(answers: Answers, s: Slice) -> tuple[dict[CellSide, Share], dict[Side, int]] | None:
    layer: UtilityLayer | None = answers.find(UTILITY, s)
    held = answers.find(HOLDS[Weapon.operator], s)
    if layer is None or held is None:
        return None
    return (
        {(a.cell, a.side): a.rounds for a in layer.cells_any},
        {side: getattr(held.hold, side).total for side in Side},
    )


def difference(answers: Answers, mine: Slice, theirs: Slice) -> list[CellDiff]:
    ours, others = _covered(answers, mine), _covered(answers, theirs)
    if ours is None or others is None:
        return []

    def share(of: tuple[dict[CellSide, Share], dict[Side, int]], at: CellSide) -> Share:
        cells, played = of
        return cells.get(at) or Share(count=0, total=played[at[1]])

    out = [
        CellDiff(
            cell=cell,
            callout=near(mine.map or "", cell) or "",
            side=side,
            team=share(ours, (cell, side)),
            opponent=share(others, (cell, side)),
        )
        for cell, side in ours[0].keys() | others[0].keys()
    ]
    return sorted(out, key=lambda d: (-(d.team.count + d.opponent.count), d.cell, d.side))


def build(answers: Answers, team: Slice, opponent: Slice) -> MatchupOut | None:
    mine, theirs = team.on(None), opponent.on(None)
    sides = _side(answers, mine), _side(answers, theirs)
    if sides[0] is None or sides[1] is None:
        return None
    return MatchupOut(
        team=sides[0],
        opponent=sides[1],
        habits=_habits(answers.find(HABITS, mine), answers.find(HABITS, theirs)),
        counters=counters(answers.store, team.window, team.team, opponent.team),
        difference=difference(answers, team, opponent) if team.map else [],
        win=rating.chance(answers.store, team.team, opponent.team),
    )
