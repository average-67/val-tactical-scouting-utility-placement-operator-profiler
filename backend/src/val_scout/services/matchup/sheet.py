from collections import Counter as Tally
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.numbers.evidence import Share
from val_scout.schemas.enums import HabitKey, Stance, Weapon
from val_scout.schemas.matchup.matchup import OperatorSummary
from val_scout.schemas.matchup.sheet import SheetFinding, SheetMap, SheetOut
from val_scout.services.live.answers import HABITS, HOLDS, OVERVIEW, SPOTS, TIMING, UTILITY, VETO
from val_scout.services.matches.review import lines_held
from val_scout.services.spots.picks import defaults

if TYPE_CHECKING:
    from collections.abc import Iterator

    from val_scout.schemas.map.maps import UtilityLayer
    from val_scout.schemas.map.spots import Spot, SpotsOut
    from val_scout.schemas.matchup.matchup import Counter
    from val_scout.schemas.operator.holds import OperatorOut
    from val_scout.schemas.operator.timing import OperatorTimingOut
    from val_scout.schemas.rounds.habits import HabitsOut
    from val_scout.schemas.rounds.overview import OverviewOut
    from val_scout.schemas.veto import VetoOut
    from val_scout.services.live.answers import Answers
    from val_scout.services.matches.slices import Slice

type Line = tuple[str, Share]


class OnMap(NamedTuple):
    name: str
    overview: OverviewOut
    habits: HabitsOut
    spots: SpotsOut | None
    timing: OperatorTimingOut | None
    utility: UtilityLayer | None
    held: Share


def pool(overview: OverviewOut, veto: VetoOut | None) -> list[str]:
    active = set(veto.pool) if veto and veto.pool else None
    return [m.map for m in overview.maps if active is None or m.map in active]


def _operator(op: OperatorOut | None, map_name: str) -> OperatorSummary:
    held = next((h.hold for h in op.by_map if h.map == map_name), None) if op else None
    return OperatorSummary(hold=held, main_holder=op.main_holder if op else None)


def _place(s: Spot) -> str:
    return s.callout or f"cell {s.cell}"


def _top_utility(spots: SpotsOut) -> Iterator[Line]:
    casts = Tally[str]()
    for a in spots.abilities:
        casts[a.cls] += a.uses.count
    if casts.total():
        kind, count = max(casts.items(), key=lambda p: (p[1], p[0]))
        yield f"Most used utility kind: {kind}", Share(count=count, total=casts.total())
    if spots.spots:
        s = max(spots.spots, key=lambda spot: (spot.rounds.count, spot.ability, -spot.cell))
        yield f"Most used utility area: {_place(s)}", s.rounds


def _record(m: OnMap) -> Iterator[Line]:
    for w in m.timing.windows if m.timing else []:
        if w.stance == Stance.forward:
            yield f"Operator holder forward at {w.start_s}-{w.end_s} s", w.rate
            break
    if m.held.total:
        yield "Sheet lines that held in later series", m.held
    for pick in m.overview.between_maps.after_lost_map_pick:
        if pick.map == m.name:
            yield "Picked after a lost map", pick.rate
    if m.utility and m.utility.stacked:
        r = m.utility.stacked[0]
        yield f"Stacked {r.kind} at {r.area} on {r.side}", r.rounds


def _lines(m: OnMap) -> Iterator[Line]:
    if m.spots:
        yield from _top_utility(m.spots)
    yield from _record(m)
    for s in defaults(m.spots.spots) if m.spots else []:
        yield f"Setup: {s.agent} {s.ability} at {_place(s)}", s.rounds


def findings(m: OnMap) -> list[SheetFinding]:
    return [
        SheetFinding(map=m.name, label=label, rate=Share(count=rate.count, total=rate.total))
        for label, rate in _lines(m)
    ]


def _maps(answers: Answers, s: Slice, overview: OverviewOut, veto: VetoOut | None) -> list[OnMap]:
    held = lines_held(answers.store, s.team)
    return [
        OnMap(
            name=name,
            overview=overview,
            habits=habits,
            spots=answers.find(SPOTS, s.on(name)),
            timing=answers.find(TIMING[Weapon.operator], s.on(name)),
            utility=answers.find(UTILITY, s.on(name)),
            held=held.get(name, Share(count=0, total=0)),
        )
        for name in pool(overview, veto)
        if (habits := answers.find(HABITS, s.on(name)))
    ]


def build(answers: Answers, s: Slice, counters: list[Counter]) -> SheetOut:
    overview, veto = answers.read(OVERVIEW, s), answers.find(VETO, s)
    operator = answers.find(HOLDS[Weapon.operator], s)
    vetoes = {v.map: v for v in veto.maps} if veto else {}
    maps = _maps(answers, s, overview, veto)
    out = []
    for m in maps:
        by_key = {h.key: h for h in m.habits.habits}
        out.append(
            SheetMap(
                map=m.name,
                veto=vetoes.get(m.name),
                pistol=by_key[HabitKey.pistol],
                post_plant=by_key[HabitKey.post_plant],
                comp=by_key.get(HabitKey.comp),
                operator=_operator(operator, m.name),
                defaults=defaults(m.spots.spots) if m.spots else [],
                counters=[c for c in counters if c.map == m.name],
            )
        )
    return SheetOut(maps=out, findings=[line for m in maps for line in findings(m)])
