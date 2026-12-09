# B11: the one-page sheet on a team against one opponent, put together at request time from the
# stored overview, veto, Operator, habits, spots and matchup answers of one window; nothing is
# counted here.

from typing import TYPE_CHECKING

from val_scout.schemas.enums import Feature, HabitKey
from val_scout.schemas.habits import HabitsOut
from val_scout.schemas.matchup import OperatorSummary
from val_scout.schemas.operator import OperatorOut
from val_scout.schemas.sheet import Chip, SheetMap, SheetOut
from val_scout.schemas.spots import SpotsOut
from val_scout.schemas.veto import VetoOut

if TYPE_CHECKING:
    from collections.abc import Callable

    from val_scout.schemas.matchup import MatchupOut
    from val_scout.schemas.overview import OverviewOut
    from val_scout.schemas.spots import Spot

# a stored answer of the sheet's team and window by feature and map; None when none is stored
type Read = Callable[[Feature, str | None], object]

DEFAULTS = 3
CHIPPED = (HabitKey.pistol, HabitKey.post_plant, HabitKey.comp)  # the figures a page tags


# the maps the team plays, most played first, without one it bans in most of its vetoed series
def pool(overview: OverviewOut, veto: VetoOut | None) -> list[str]:
    bans = {v.map: v.bans for v in veto.maps} if veto else {}
    return [
        m.map for m in overview.maps if not (m.map in bans and 2 * bans[m.map].x > bans[m.map].n)
    ]


# a setup: most of its casts before 20 s (the habit test's line), most rounds first
def defaults(spots: SpotsOut | None) -> list[Spot]:
    found = [s for s in spots.spots if 2 * s.early.x > s.early.n] if spots else []
    return sorted(found, key=lambda s: (-s.rounds.x, s.side, s.cell, s.ability))[:DEFAULTS]


def _operator(op: OperatorOut | None, map_name: str) -> OperatorSummary:
    held = next((h.hold for h in op.by_map if h.map == map_name), None) if op else None
    return OperatorSummary(hold=held, main_holder=op.main_holder if op else None)


# `maps`: per map of the pool, its stored habits and spots (None when not stored)
def compose(
    maps: dict[str, tuple[HabitsOut, SpotsOut | None]],
    veto: VetoOut | None,
    operator: OperatorOut | None,
    matchup: MatchupOut,
) -> SheetOut:
    vetoes = {v.map: v for v in veto.maps} if veto else {}
    out = []
    for m, (habits, spots) in maps.items():
        by_key = {h.key: h for h in habits.habits}
        comp = by_key.get(HabitKey.comp)
        out.append(
            SheetMap(
                map=m,
                veto=vetoes.get(m),
                pistol=by_key[HabitKey.pistol].rate,
                post_plant=by_key[HabitKey.post_plant].rate,
                chips=[Chip(field=k, repeats=by_key[k].repeats) for k in CHIPPED if k in by_key],
                comp=(comp.comp or []) if comp else [],
                operator=_operator(operator, m),
                defaults=defaults(spots),
                counters=[c for c in matchup.counters if c.map == m],
            )
        )
    return SheetOut(maps=out)


def from_answers(read: Read, overview: OverviewOut, matchup: MatchupOut) -> SheetOut:
    found = read(Feature.veto, None)
    veto = VetoOut.model_validate(found) if found else None
    found = read(Feature.operator, None)
    operator = OperatorOut.model_validate(found) if found else None
    maps = {}
    for m in pool(overview, veto):
        habits, spots = read(Feature.habits, m), read(Feature.spots, m)
        if habits:
            maps[m] = (
                HabitsOut.model_validate(habits),
                SpotsOut.model_validate(spots) if spots else None,
            )
    return compose(maps, veto, operator, matchup)
