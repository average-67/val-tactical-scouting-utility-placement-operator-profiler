from typing import TYPE_CHECKING

from val_scout.core.evidence import Evidence
from val_scout.schemas.enums import Feature, HabitKey
from val_scout.schemas.habits import Habit, HabitsOut
from val_scout.schemas.matchup import OperatorSummary
from val_scout.schemas.operator import OperatorOut
from val_scout.schemas.sheet import SheetComp, SheetMap, SheetOut, SheetRate
from val_scout.schemas.spots import SpotsOut
from val_scout.schemas.veto import VetoOut

if TYPE_CHECKING:
    from val_scout.dao.answers import Read
    from val_scout.schemas.matchup import Counter
    from val_scout.schemas.overview import OverviewOut
    from val_scout.schemas.spots import Spot

DEFAULTS = 3


def pool(overview: OverviewOut, veto: VetoOut | None) -> list[str]:
    bans = {v.map: v.bans for v in veto.maps} if veto else {}
    return [
        m.map for m in overview.maps if not (m.map in bans and 2 * bans[m.map].x > bans[m.map].n)
    ]


# The habit test defines a setup as most casts before 20 seconds.
def defaults(spots: SpotsOut | None) -> list[Spot]:
    found = [s for s in spots.spots if 2 * s.early.x > s.early.n] if spots else []
    return sorted(found, key=lambda s: (-s.rounds.x, s.side, s.cell, s.ability))[:DEFAULTS]


def _operator(op: OperatorOut | None, map_name: str) -> OperatorSummary:
    held = next((h.hold for h in op.by_map if h.map == map_name), None) if op else None
    return OperatorSummary(
        hold=held,
        main_holder=op.main_holder if op else None,
        holder_evidence=op.holder_evidence if op else None,
        holder_test=op.holder_test if op else None,
    )


def _figure(h: Habit) -> SheetRate:
    return SheetRate(rate=h.rate, evidence=h.evidence, test=h.test)


def compose(
    maps: dict[str, tuple[HabitsOut, SpotsOut | None]],
    veto: VetoOut | None,
    operator: OperatorOut | None,
    counters: list[Counter],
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
                pistol=_figure(by_key[HabitKey.pistol]),
                post_plant=_figure(by_key[HabitKey.post_plant]),
                comp=SheetComp(
                    agents=(comp.comp or []) if comp else [],
                    evidence=comp.evidence if comp else Evidence.history,
                    test=comp.test if comp else None,
                ),
                operator=_operator(operator, m),
                defaults=defaults(spots),
                counters=[c for c in counters if c.map == m],
            )
        )
    return SheetOut(maps=out)


READS = (Feature.veto, Feature.operator, Feature.habits, Feature.spots)


# counters: the matchup's, aimed at one opponent; empty without one
def from_answers(read: Read, overview: OverviewOut, counters: list[Counter]) -> SheetOut:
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
    return compose(maps, veto, operator, counters)
