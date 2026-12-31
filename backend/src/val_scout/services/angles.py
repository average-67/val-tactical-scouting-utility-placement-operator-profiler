from bisect import bisect_left
from collections import Counter, defaultdict
from operator import attrgetter
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.angles import (
    ANGLE_GRID,
    ANGLE_KILLS,
    ANGLE_SERIES,
    ANGLE_TOP,
    top_angle,
)
from val_scout.core.angles import league_cell as league_top
from val_scout.core.evidence import Share
from val_scout.core.floor import cell_at
from val_scout.core.rules import ANGLE_WEAPON
from val_scout.dao.reads.games import event_starts, games
from val_scout.schemas.enums import Side
from val_scout.schemas.operator_timing import KillAngle
from val_scout.services import sights

if TYPE_CHECKING:
    from collections.abc import Iterator
    from datetime import datetime

    from val_scout.dao.store import Store
    from val_scout.schemas.enums import Weapon
    from val_scout.services.sights import Shot
    from val_scout.services.slices import Slice


class Kill(NamedTuple):
    at: datetime
    event: str
    series: int
    team: str
    angle: tuple[int, int]


class Trial(NamedTuple):
    team: str
    series: int
    hit: int
    league_hit: int
    n: int


def _angle(shot: Shot) -> tuple[int, int]:
    return cell_at(shot.ku, shot.kv, ANGLE_GRID), cell_at(shot.vu, shot.vv, ANGLE_GRID)


def trials(store: Store, weapon: Weapon = ANGLE_WEAPON) -> Iterator[Trial]:
    mine: dict[tuple[str, str, str], list[Kill]] = defaultdict(list)
    league: dict[tuple[str, str, int], list[Kill]] = defaultdict(list)
    for g in games(store):
        for shot in sights.shots(store, g):
            if shot.weapon == weapon:
                kill = Kill(g.started_at, g.event_key, g.series, shot.team, _angle(shot))
                mine[shot.team, g.map, shot.side].append(kill)
                league[g.map, shot.side, kill.angle[0]].append(kill)
    begins = event_starts(store)
    for (team, name, side), found in mine.items():
        for event in sorted({k.event for k in found}, key=lambda e: (begins[e], e)):
            top = top_angle([(k.angle, k.series) for k in found if k.at < begins[event]])
            if top is None:
                continue
            others = league[name, side, top[0]]
            earlier = others[: bisect_left(others, begins[event], key=attrgetter("at"))]
            rival = league_top([(k.team, k.angle[1]) for k in earlier if k.team != team])
            there = [k for k in found if k.event == event and k.angle[0] == top[0]]
            if rival is None:
                continue
            for series in sorted({k.series for k in there}):
                victims = [k.angle[1] for k in there if k.series == series]
                hit, league_hit = victims.count(top[1]), victims.count(rival)
                yield Trial(team, series, hit, league_hit, len(victims))


def build(store: Store, s: Slice) -> list[KillAngle]:
    shots = sights.fired(store, s).get(ANGLE_WEAPON, [])
    totals = Counter(shot.side for shot in shots)
    series: dict[tuple[str, int, int], list[int]] = defaultdict(list)
    for shot in shots:
        series[shot.side, *_angle(shot)].append(shot.series)
    out: list[KillAngle] = []
    for side in sorted(totals):
        gated = [
            (key, found)
            for key, found in series.items()
            if key[0] == side and len(found) >= ANGLE_KILLS and len({*found}) >= ANGLE_SERIES
        ]
        gated.sort(key=lambda f: (-len(f[1]), f[0]))
        out += [
            KillAngle(
                side=Side(side),
                from_cell=a,
                to_cell=b,
                kills=Share(count=len(found), total=totals[side]),
                series=len({*found}),
            )
            for (_, a, b), found in gated[:ANGLE_TOP]
        ]
    return out
