from typing import TYPE_CHECKING

from val_scout.schemas.enums import Feature, HabitKey
from val_scout.schemas.habits import HabitsOut
from val_scout.schemas.matchup import OperatorSummary
from val_scout.schemas.operator import OperatorOut
from val_scout.schemas.sheet import SheetMap, SheetOut
from val_scout.schemas.spots import SpotsOut
from val_scout.schemas.veto import VetoOut
from val_scout.services.spots.picks import defaults

if TYPE_CHECKING:
    from val_scout.dao.answers import Read
    from val_scout.schemas.matchup import Counter
    from val_scout.schemas.overview import OverviewOut


# the maps in rotation (`VetoOut.pool`, the one definition) the team has played, most played first;
# without a stored veto every map it played
def pool(overview: OverviewOut, veto: VetoOut | None) -> list[str]:
    active = set(veto.pool) if veto and veto.pool else None
    return [m.map for m in overview.maps if active is None or m.map in active]


def _operator(op: OperatorOut | None, map_name: str) -> OperatorSummary:
    held = next((h.hold for h in op.by_map if h.map == map_name), None) if op else None
    return OperatorSummary(hold=held, main_holder=op.main_holder if op else None)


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
        out.append(
            SheetMap(
                map=m,
                veto=vetoes.get(m),
                pistol=by_key[HabitKey.pistol],
                post_plant=by_key[HabitKey.post_plant],
                comp=by_key.get(HabitKey.comp),
                operator=_operator(operator, m),
                defaults=defaults(spots.spots) if spots else [],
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
