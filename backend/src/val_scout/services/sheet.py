from collections import Counter as Tally
from dataclasses import dataclass, field
from typing import TYPE_CHECKING

from val_scout.core.evidence import Share
from val_scout.schemas.enums import Feature, HabitKey, Stance
from val_scout.schemas.habits import HabitsOut
from val_scout.schemas.maps import UtilityLayer
from val_scout.schemas.matchup import OperatorSummary
from val_scout.schemas.operator import OperatorOut
from val_scout.schemas.operator_timing import OperatorTimingOut
from val_scout.schemas.sheet import SheetFinding, SheetMap, SheetOut
from val_scout.schemas.spots import SpotsOut
from val_scout.schemas.veto import VetoOut
from val_scout.services.spots.picks import defaults
from val_scout.services.veto.plan import readiness

if TYPE_CHECKING:
    from collections.abc import Callable

    from val_scout.dao.answers import Read
    from val_scout.schemas.matchup import Counter
    from val_scout.schemas.overview import OverviewOut
    from val_scout.schemas.review import StoredReview
    from val_scout.schemas.spots import Spot


# the maps in rotation (`VetoOut.pool`, the one definition) the team has played, most played first;
# without a stored veto every map it played
def pool(overview: OverviewOut, veto: VetoOut | None) -> list[str]:
    active = set(veto.pool) if veto and veto.pool else None
    return [m.map for m in overview.maps if active is None or m.map in active]


def _operator(op: OperatorOut | None, map_name: str) -> OperatorSummary:
    held = next((h.hold for h in op.by_map if h.map == map_name), None) if op else None
    return OperatorSummary(hold=held, main_holder=op.main_holder if op else None)


@dataclass
class Stored:
    overview: OverviewOut | None = None
    timing: dict[str, OperatorTimingOut] = field(default_factory=dict)
    layers: dict[str, UtilityLayer] = field(default_factory=dict)
    review: StoredReview | None = None


def _top_kind(spots: SpotsOut) -> tuple[str, int, int] | None:
    casts = Tally[str]()
    for a in spots.abilities:
        casts[a.cls] += a.uses.count
    total = sum(casts.values())
    return (*max(casts.items(), key=lambda p: (p[1], p[0])), total) if total else None


def _place(s: Spot) -> str:
    return s.callout or f"cell {s.cell}"


def _history(m: str, stored: Stored, line: Callable[[str, int, int], SheetFinding]) -> list:
    out = []
    if timing := stored.timing.get(m):
        w = next((w for w in timing.windows if w.stance == Stance.forward), None)
        if w:
            span = f"{w.start_s}-{w.end_s} s"
            out.append(line(f"Operator holder forward at {span}", w.rate.count, w.rate.total))
    held = next((r.lines_held for r in readiness(stored.review, {m}) if r.lines_held.total), None)
    if held:
        out.append(line("Sheet lines that held in later series", held.count, held.total))
    if stored.overview:
        after = stored.overview.between_maps.after_lost_map_pick
        if pick := next((p for p in after if p.map == m), None):
            out.append(line("Picked after a lost map", pick.rate.count, pick.rate.total))
    if (layer := stored.layers.get(m)) and layer.stacked:
        r = layer.stacked[0]
        out.append(
            line(f"Stacked {r.kind} at {r.area} on {r.side}", r.rounds.count, r.rounds.total)
        )
    return out


def findings(m: str, spots: SpotsOut | None, stored: Stored) -> list[SheetFinding]:
    def line(label: str, count: int, total: int) -> SheetFinding:
        return SheetFinding(map=m, label=label, rate=Share(count=count, total=total))

    out = []
    if spots and (top := _top_kind(spots)):
        out.append(line(f"Most used utility kind: {top[0]}", top[1], top[2]))
    if spots and spots.spots:
        s = max(spots.spots, key=lambda spot: (spot.rounds.count, spot.ability, -spot.cell))
        out.append(line(f"Most used utility area: {_place(s)}", s.rounds.count, s.rounds.total))
    out += _history(m, stored, line)
    if spots:
        out += [
            line(f"Setup: {s.agent} {s.ability} at {_place(s)}", s.rounds.count, s.rounds.total)
            for s in defaults(spots.spots)
        ]
    return out


def compose(
    maps: dict[str, tuple[HabitsOut, SpotsOut | None]],
    veto: VetoOut | None,
    operator: OperatorOut | None,
    counters: list[Counter],
    stored: Stored | None = None,
) -> SheetOut:
    vetoes = {v.map: v for v in veto.maps} if veto else {}
    out, found = [], []
    for m, (habits, spots) in maps.items():
        found += findings(m, spots, stored or Stored())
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
    return SheetOut(maps=out, findings=found)


READS = (
    Feature.veto,
    Feature.operator,
    Feature.habits,
    Feature.spots,
    Feature.operator_timing,
    Feature.maps_utility,
)


# counters: the matchup's, aimed at one opponent; empty without one
def from_answers(
    read: Read,
    overview: OverviewOut,
    counters: list[Counter],
    review: StoredReview | None = None,
) -> SheetOut:
    found = read(Feature.veto, None)
    veto = VetoOut.model_validate(found) if found else None
    found = read(Feature.operator, None)
    operator = OperatorOut.model_validate(found) if found else None
    maps, stored = {}, Stored(overview=overview, review=review)
    for m in pool(overview, veto):
        if found := read(Feature.operator_timing, m):
            stored.timing[m] = OperatorTimingOut.model_validate(found)
        if found := read(Feature.maps_utility, m):
            stored.layers[m] = UtilityLayer.model_validate(found)
        habits, spots = read(Feature.habits, m), read(Feature.spots, m)
        if habits:
            maps[m] = (
                HabitsOut.model_validate(habits),
                SpotsOut.model_validate(spots) if spots else None,
            )
    return compose(maps, veto, operator, counters, stored)
