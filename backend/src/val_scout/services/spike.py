from collections import Counter, defaultdict
from dataclasses import dataclass, field
from functools import cache
from typing import TYPE_CHECKING

from val_scout.core.callouts import nearest_site, sites
from val_scout.core.evidence import Share
from val_scout.core.floor import GRID
from val_scout.core.windows import facing
from val_scout.dao.build_reads import spike as spike_reads
from val_scout.dao.run_cache import per_run
from val_scout.schemas.enums import Side
from val_scout.schemas.maps import FightBy
from val_scout.schemas.spike import SpikeMap, SpikeOut, SpikeSide, SpikeSite, SpikeSpot, SpikeTime
from val_scout.services import rows

if TYPE_CHECKING:
    from sqlalchemy import Connection

PARTS: tuple[tuple[int, int | None], ...] = ((0, 30), (30, 60), (60, None))
TOP_PLANTERS = 5


@dataclass
class Tally:
    rounds: int = 0
    plants: int = 0
    wins: int = 0  # rounds won after a plant
    cells: Counter[int] = field(default_factory=Counter)  # plants with a place
    won: Counter[int] = field(default_factory=Counter)  # cell -> rounds won after the plant
    parts: Counter[int] = field(default_factory=Counter)  # index in PARTS -> plants
    planters: Counter[tuple[str, str]] = field(default_factory=Counter)  # (player id, agent)

    def add(self, other: Tally) -> None:
        self.rounds += other.rounds
        self.plants += other.plants
        self.wins += other.wins
        self.cells += other.cells
        self.won += other.won

    def take(self, other: Tally) -> None:
        self.rounds -= other.rounds
        self.plants -= other.plants
        self.wins -= other.wins
        self.cells -= other.cells
        self.won -= other.won


# (window, map, side) -> team -> tally; a `facing` window has one, under ""
type Found = dict[tuple[str, str, str], dict[str, Tally]]


@per_run
@cache
def tallies(conn: Connection) -> Found:
    out: Found = defaultdict(lambda: defaultdict(Tally))
    k = rows.counted(conn)
    for team, window, m, side, n in spike_reads.side_rounds(conn, k):
        out[window, m, side][rows.owners(team, window)[0]].rounds += int(n)
    for team, window, m, side, at, second, player, agent, won, n in spike_reads.spikes(conn, k):
        t = out[window, m, side][rows.owners(team, window)[0]]
        t.plants += n
        t.wins += n * bool(won)
        if at is not None:
            t.cells[at] += n
            t.won[at] += n * bool(won)
        if second is not None:
            t.parts[next(i for i, (_, end) in enumerate(PARTS) if end is None or second < end)] += n
        t.planters[player, agent or ""] += n
    return out


def _site(map_name: str, name: str, mine: Tally, rest: Tally) -> SpikeSite:
    def here(cell_counts: Counter[int]) -> Counter[int]:
        return Counter({c: n for c, n in cell_counts.items() if nearest_site(map_name, c) == name})

    cells = here(mine.cells)
    return SpikeSite(
        site=name,
        planted=Share(count=cells.total(), total=mine.cells.total()),
        league=Share(count=here(rest.cells).total(), total=rest.cells.total()),
        won=Share(count=here(mine.won).total(), total=cells.total()),
        spots=[
            SpikeSpot(
                cell=c,
                u=(c % GRID + 0.5) / GRID,
                v=(c // GRID + 0.5) / GRID,
                planted=Share(count=n, total=cells.total()),
            )
            for c, n in sorted(cells.items(), key=lambda kv: (-kv[1], kv[0]))
        ],
    )


def _planters(mine: Tally, handles: dict[str, str]) -> list[FightBy]:
    by: dict[str, Counter[str]] = defaultdict(Counter)
    for (player, agent), n in mine.planters.items():
        if player in handles:
            by[handles[player]][agent] += n
    top = sorted(by.items(), key=lambda kv: (-kv[1].total(), kv[0]))[:TOP_PLANTERS]
    return [
        FightBy(player=p, agent=min(a, key=lambda x: (-a[x], x)), count=a.total()) for p, a in top
    ]


# the league: every other team, less the team's opponents in the games against it
def _league(found: Found, team: str, window: str, m: str, side: Side) -> Tally:
    rest = Tally()
    for other, t in found[window, m, side].items():
        if other != team:
            rest.add(t)
    if met := found.get((facing(window, team), m, side)):
        rest.take(met[""])
    return rest


def _side(
    map_name: str, side: Side, mine: Tally, rest: Tally, handles: dict[str, str]
) -> SpikeSide:
    n = mine.plants
    found = [_site(map_name, name, mine, rest) for name in sites(map_name)]
    return SpikeSide(
        side=side,
        planted=Share(count=n, total=mine.rounds),
        league=Share(count=rest.plants, total=rest.rounds),
        won=Share(count=mine.wins, total=n),
        league_won=Share(count=rest.wins, total=rest.plants),
        times=[
            SpikeTime(from_s=a, to_s=b, planted=Share(count=mine.parts[i], total=n))
            for i, (a, b) in enumerate(PARTS)
        ],
        sites=sorted(found, key=lambda s: (-s.planted.count, s.site)),
        planters=_planters(mine, handles) if side == Side.attacker else [],
    )


def build(conn: Connection, team: str, window: str) -> SpikeOut | None:
    found = tallies(conn)
    handles = rows.lineup(conn, team, window)
    maps = [
        SpikeMap(
            map=m,
            sides=[
                _side(
                    m,
                    side,
                    found[window, m, side][team],
                    _league(found, team, window, m, side),
                    handles,
                )
                for side in (Side.attacker, Side.defender)
                if team in found.get((window, m, side), {})
            ],
        )
        for m in sorted({m for w, m, _ in found if w == window})
    ]
    kept = [m for m in maps if m.sides]
    return SpikeOut(maps=kept) if kept else None
