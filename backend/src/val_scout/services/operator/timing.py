from collections import Counter, defaultdict
from math import isnan
from typing import TYPE_CHECKING

from val_scout.core.callouts import near
from val_scout.core.evidence import Share
from val_scout.core.floor import cell_at, inside
from val_scout.core.minimaps import place
from val_scout.core.rules import ANGLE_WEAPON, ROUND_SECONDS, TIME_WINDOWS
from val_scout.dao.reads.events import kills, tracks
from val_scout.dao.reads.games import games_by_id, handles
from val_scout.dao.reads.rounds import round_facts
from val_scout.dao.store import kept
from val_scout.schemas.enums import Side, Stance, Weapon
from val_scout.schemas.operator_timing import OperatorTimingOut, TimingWindow, WindowCell
from val_scout.services import angles, layers, sights
from val_scout.services.landmarks import axis
from val_scout.services.slices import detail_games, league, own

if TYPE_CHECKING:
    from collections.abc import Iterator, Mapping

    from val_scout.dao.reads.events import Track
    from val_scout.dao.store import Store
    from val_scout.services.slices import Counted, Pair, Slice

TOP_CELLS = 5
LAYERED = frozenset({Weapon.operator, Weapon.outlaw, Weapon.judge})

type Seen = tuple[str, int, bool]


def _window_at(second: int) -> int:
    return next(
        i for i, (_, end) in enumerate(TIME_WINDOWS) if second < end or end == ROUND_SECONDS
    )


def held_tracks(store: Store) -> dict[Pair, list[Track]]:
    return tracks(store, *Weapon)


@kept
def stances(store: Store) -> Counted[Seen]:
    out: dict[Pair, Counter[Seen]] = {}
    for (game, team), found in held_tracks(store).items():
        name = games_by_id(store)[game].map
        if (along := axis(store, name)) is None:
            continue
        ahead: dict[tuple[int, str, int], bool] = {}
        for track in found:
            if track.side == Side.defender:
                for second, u, v in track.places():
                    key = (track.round, track.weapon, _window_at(second))
                    if not isnan(u) and not ahead.get(key):
                        ahead[key] = along.forward(place(name, u, v))
        out[game, team] = Counter((weapon, i, far) for (_, weapon, i), far in ahead.items())
    return out


def stood(found: Mapping[Seen, int], weapon: Weapon) -> list[Share]:
    return [
        Share(
            count=found.get((weapon, i, True), 0),
            total=found.get((weapon, i, True), 0) + found.get((weapon, i, False), 0),
        )
        for i in range(len(TIME_WINDOWS))
    ]


def _placed(store: Store, s: Slice, weapon: Weapon) -> Iterator[tuple[int, Track, int, int]]:
    for g in detail_games(store, s):
        for track in held_tracks(store).get((g.game, s.team), ()):
            if track.weapon == weapon:
                for second, u, v in track.places():
                    if inside(u, v):
                        yield g.game, track, second, cell_at(u, v)


def _killed(store: Store, s: Slice, weapon: Weapon) -> Counter[tuple[int, str]]:
    return Counter(
        (cell_at(k.killer_u, k.killer_v), k.killer_side)
        for g in detail_games(store, s)
        for k in kills(store).get(g.game, ())
        if k.weapon == weapon and k.killer_team == s.team and inside(k.killer_u, k.killer_v)
    )


def _window(i: int, rate: Share, cells: list[WindowCell], rounds: int = 0) -> TimingWindow:
    ahead = Stance.forward if 2 * rate.count > rate.total else Stance.held_back
    start, end = TIME_WINDOWS[i]
    return TimingWindow(
        start_s=start,
        end_s=end,
        stance=ahead if rate.total else Stance.none,
        rate=rate,
        cells=cells,
        no_operator_alive=Share(count=rounds - rate.total if rounds else 0, total=rounds),
    )


class Timing:
    def __init__(self, store: Store, s: Slice, weapon: Weapon) -> None:
        self.map = s.map or ""
        self.held: Counter[tuple[int, str]] = Counter()
        seen: dict[int, set[tuple[int, int, int]]] = defaultdict(set)
        for game, track, second, cell in _placed(store, s, weapon) if weapon in LAYERED else ():
            self.held[cell, track.side] += 1
            if track.side == Side.defender:
                seen[_window_at(second)].add((game, track.round, cell))
        self.cells = {i: Counter(cell for *_, cell in found) for i, found in seen.items()}
        self.rounds = sum(
            r.side == Side.defender
            for g in detail_games(store, s)
            for r in round_facts(store)[g.game, s.team].values()
        )

    def top_cells(self, i: int) -> list[WindowCell]:
        top = sorted(self.cells.get(i, {}).items(), key=lambda c: (-c[1], c[0]))[:TOP_CELLS]
        return [
            WindowCell(
                cell=c,
                callout=near(self.map, c) or "",
                rounds=Share(count=n, total=self.rounds),
            )
            for c, n in top
        ]


def build(store: Store, s: Slice, weapon: Weapon = Weapon.operator) -> OperatorTimingOut:
    found, name = Timing(store, s, weapon), s.map or ""
    mine, others = own(store, stances, s), league(store, stances, s)
    layered = weapon in LAYERED
    return OperatorTimingOut(
        windows=[
            _window(i, rate, found.top_cells(i), found.rounds)
            for i, rate in enumerate(stood(mine, weapon))
        ],
        league=[_window(i, rate, []) for i, rate in enumerate(stood(others, weapon))],
        layer=layers.plain(name, found.held),
        kills=layers.plain(name, _killed(store, s, weapon) if layered else Counter()),
        league_sight_lines=sights.lines(
            handles(store), name, weapon, sights.fired_by_others(store, s, weapon)
        )
        if layered
        else [],
        angles=angles.build(store, s) if weapon == ANGLE_WEAPON else [],
    )
