from collections import Counter, defaultdict
from functools import cache
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core import callouts
from val_scout.core.evidence import Evidence, Rate
from val_scout.core.rules import CAST_READ_ENDS, SITE_READ_CASTS_TEST, SITE_READ_TEST
from val_scout.core.windows import is_opponent_window
from val_scout.dao.build_reads import positions as position_reads
from val_scout.dao.run_cache import per_run
from val_scout.schemas.enums import Unit
from val_scout.schemas.site_read import SiteHit, SiteReadCell, SiteReadOut
from val_scout.services import rows

if TYPE_CHECKING:
    from sqlalchemy import Connection, Subquery

MIXED = "mixed"
MAJORITY = 3  # alive attackers in one named area: its majority of the five


class Read(NamedTuple):
    end: int  # the window end the positions are taken at
    area: str
    site: str  # the site of the team's plant, after `end`


type Cell = tuple[int, str]  # (window end, area)
type Counts = dict[Cell, Counter[str]]  # rounds by the site they were planted on


# the callout most alive attackers are nearest to, when 3 or more are (research archive: the
# nearest at any distance names the plant site 64% of the time, within 3 cells only 48%)
def majority(map_name: str, cells: dict[int, int]) -> str:
    areas: Counter[str] = Counter()
    for cell, players in cells.items():
        if name := callouts.nearest(map_name, cell):
            areas[name] += players
    found = sorted(areas.items(), key=lambda a: (-a[1], a[0]))
    return found[0][0] if found and found[0][1] >= MAJORITY else MIXED


# every plant round's reads, by team and game: one per window end the plant came after
@per_run
@cache
def reads(conn: Connection, map_name: str) -> dict[tuple[str, str], list[Read]]:
    u = rows.units(conn)
    plant: dict[tuple[str, str, int], tuple[float, str]] = {}
    for game, team, rnd, t, cell in position_reads.plant_cells(conn, u, map_name):
        if (site := callouts.nearest_site(map_name, cell)) and (game, team, rnd) not in plant:
            plant[game, team, rnd] = (t, site)
    seen: dict[tuple[str, str, int, int], dict[int, int]] = defaultdict(dict)
    for game, team, rnd, end, _, cell, players in position_reads.attacker_cells(conn, u, map_name):
        seen[game, team, rnd, end][cell] = players
    out: dict[tuple[str, str], list[Read]] = defaultdict(list)
    for (game, team, rnd, end), cells in sorted(seen.items()):
        if (game, team, rnd) in plant:
            out[game, team].append(Read(end, majority(map_name, cells), plant[game, team, rnd][1]))
    for game, team, rnd, end, cells in _cast_cells(conn, u, map_name):
        if (game, team, rnd) in plant:
            out[game, team].append(Read(end, majority(map_name, cells), plant[game, team, rnd][1]))
    return dict(out)


# the casts of every plant round by window end: a cast counts for an end it came before
def _cast_cells(
    conn: Connection, u: Subquery, map_name: str
) -> list[tuple[str, str, int, int, dict[int, int]]]:
    seen: dict[tuple[str, str, int, int], dict[int, int]] = defaultdict(dict)
    for game, team, rnd, t, cell in position_reads.attacker_casts(
        conn, u, map_name, max(CAST_READ_ENDS)
    ):
        for end in CAST_READ_ENDS:
            if t < end:
                found = seen[game, team, rnd, end]
                found[cell] = found.get(cell, 0) + 1
    return [(*key, cells) for key, cells in sorted(seen.items())]


# the counts of every team and window on a map, from each kept map's reads
@per_run
@cache
def counts(conn: Connection, map_name: str) -> dict[tuple[str, str], Counts]:
    found = reads(conn, map_name)
    out: dict[tuple[str, str], Counts] = defaultdict(lambda: defaultdict(Counter))
    for team, window, game in position_reads.window_games(conn, rows.kept(conn), map_name):
        if is_opponent_window(window):
            continue
        for read in found.get((game, team), []):
            out[team, window][read.end, read.area][read.site] += 1
    return out


@per_run
@cache
def league_counts(conn: Connection, map_name: str) -> dict[str, Counts]:
    out: dict[str, Counts] = defaultdict(lambda: defaultdict(Counter))
    for (_, window), found in counts(conn, map_name).items():
        for cell, sites in found.items():
            out[window][cell].update(sites)
    return out


def cells_of(
    map_name: str, found: Counts, casts: Evidence = Evidence.history
) -> list[SiteReadCell]:
    rounds_at: Counter[int] = Counter()
    for (end, _), sites in found.items():
        rounds_at[end] += sum(sites.values())
    out = []
    for (end, area), sites in sorted(found.items()):
        total = sum(sites.values())
        shown = [(s, sites[s]) for s in callouts.sites(map_name)]
        hits = sorted(((s, x) for s, x in shown if x), key=lambda h: (-h[1], h[0]))
        out.append(
            SiteReadCell(
                by_s=end,
                evidence=casts if end in CAST_READ_ENDS else None,
                test=SITE_READ_CASTS_TEST if end in CAST_READ_ENDS else None,
                area=area,
                rounds=Rate(x=total, n=rounds_at[end], unit=Unit.rounds),
                hits=[SiteHit(site=s, rate=Rate(x=x, n=total, unit=Unit.rounds)) for s, x in hits],
            )
        )
    return out


class Markers(NamedTuple):
    positions: Evidence = Evidence.history
    casts: Evidence = Evidence.history


NO_MARKERS = Markers()


# `evidence` holds the markers of the held-out tests of the position read and the cast read
def build(
    conn: Connection,
    team: str,
    window: str,
    map_name: str,
    evidence: Markers = NO_MARKERS,
) -> SiteReadOut | None:
    mine = counts(conn, map_name).get((team, window), {})
    if not mine:
        return None
    # a last-N window is read against the league of the season its maps fall in
    league_at = rows.league_window(conn, team, window)
    own = counts(conn, map_name).get((team, league_at), {})
    rest: Counts = defaultdict(Counter)
    for cell, sites in league_counts(conn, map_name).get(league_at, {}).items():
        left = sites - own.get(cell, Counter())
        if left:
            rest[cell] = left
    return SiteReadOut(
        evidence=evidence.positions,
        test=SITE_READ_TEST,
        cells=cells_of(map_name, mine, evidence.casts),
        league=cells_of(map_name, rest, evidence.casts),
    )
