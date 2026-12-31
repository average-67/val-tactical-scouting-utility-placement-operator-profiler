from collections import Counter, defaultdict
from math import dist
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.angles import ANGLE_GRID, ANGLE_KILLS, ANGLE_SERIES, SIGHT_TOP, sight
from val_scout.core.callouts import near
from val_scout.core.evidence import Share
from val_scout.core.floor import GRID, cell_at, inside
from val_scout.core.minimaps import MINIMAPS
from val_scout.dao.reads.events import kills
from val_scout.dao.reads.games import seats, window_games
from val_scout.schemas.enums import Side
from val_scout.schemas.maps import GunRange, SightLine
from val_scout.services.slices import games_in

if TYPE_CHECKING:
    from collections.abc import Iterator

    from val_scout.dao.reads.games import Game
    from val_scout.dao.store import Store
    from val_scout.services.slices import Slice

CLOSE_M, LONG_M = 15, 30
CM = 100


class Shot(NamedTuple):
    weapon: str
    side: str
    team: str
    victim_team: str
    series: int
    ku: float
    kv: float
    vu: float
    vv: float
    metres: float
    agent: str
    player: int


def shots(store: Store, g: Game) -> Iterator[Shot]:
    agent_of = {s.player: s.agent for team in g.teams for s in seats(store).get((g.game, team), ())}
    metre = MINIMAPS[g.map].x_mult * CM
    for k in kills(store).get(g.game, ()):
        placed = inside(k.killer_u, k.killer_v) and inside(k.victim_u, k.victim_v)
        if k.weapon and placed and k.killer_team != k.victim_team:
            yield Shot(
                k.weapon,
                k.killer_side,
                k.killer_team,
                k.victim_team,
                g.series,
                k.killer_u,
                k.killer_v,
                k.victim_u,
                k.victim_v,
                dist((k.killer_u, k.killer_v), (k.victim_u, k.victim_v)) / metre,
                agent_of.get(k.killer) or "",
                k.killer,
            )


def fired(store: Store, s: Slice) -> dict[str, list[Shot]]:
    out: dict[str, list[Shot]] = defaultdict(list)
    for g in games_in(store, s):
        for shot in shots(store, g):
            if shot.team == s.team:
                out[shot.weapon].append(shot)
    return dict(out)


def fired_by_others(store: Store, s: Slice, weapon: str) -> list[Shot]:
    return [
        shot
        for g in window_games(store, s.window, s.map)
        if s.team not in g.teams and (s.opponent is None or s.opponent in g.teams)
        for shot in shots(store, g)
        if shot.weapon == weapon and s.opponent in {None, shot.victim_team}
    ]


def _most(found: Counter[str]) -> str:
    return min(found, key=lambda x: (-found[x], x)) if found else ""


def lines(
    handles: dict[int, str], map_name: str, weapon: str, found: list[Shot]
) -> list[SightLine]:
    out: list[SightLine] = []
    for side in sorted({f.side for f in found}):
        mine = [f for f in found if f.side == side]
        spots: dict[int, list[Shot]] = defaultdict(list)
        for f in mine:
            spots[cell_at(f.ku, f.kv, ANGLE_GRID)].append(f)
        kept = [
            (c, fs)
            for c, fs in spots.items()
            if len(fs) >= ANGLE_KILLS and len({f.series for f in fs}) >= ANGLE_SERIES
        ]
        kept.sort(key=lambda x: (-len(x[1]), x[0]))
        for _, fs in kept[:SIGHT_TOP]:
            s = sight([(f.ku, f.kv, f.vu, f.vv) for f in fs])
            at = cell_at(sum(f.ku for f in fs) / len(fs), sum(f.kv for f in fs) / len(fs), GRID)
            out.append(
                SightLine(
                    weapon=weapon,
                    side=Side(side),
                    cell=at,
                    callout=near(map_name, at) or "",
                    bearing=s.bearing,
                    spread=s.spread,
                    reach=s.reach,
                    kills=Share(count=len(fs), total=len(mine)),
                    series=len({f.series for f in fs}),
                    agent=_most(Counter(f.agent for f in fs if f.agent)),
                    player=_most(Counter(handles[f.player] for f in fs if f.player in handles)),
                )
            )
    return out


def ranges(weapon: str, found: list[Shot]) -> list[GunRange]:
    out = []
    for side in sorted({f.side for f in found}):
        far = [f.metres for f in found if f.side == side]
        close, long = sum(m < CLOSE_M for m in far), sum(m >= LONG_M for m in far)
        out.append(
            GunRange(
                weapon=weapon,
                side=Side(side),
                close=Share(count=close, total=len(far)),
                mid=Share(count=len(far) - close - long, total=len(far)),
                long=Share(count=long, total=len(far)),
            )
        )
    return out
