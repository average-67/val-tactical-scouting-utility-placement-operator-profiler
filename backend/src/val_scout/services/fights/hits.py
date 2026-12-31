from bisect import bisect_left
from collections import Counter, defaultdict
from operator import attrgetter
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.agents.abilities import CLASS_OF
from val_scout.core.fights.hits import league_top as league_cells
from val_scout.core.fights.hits import top_cells
from val_scout.core.map.floor import cell_at, inside
from val_scout.core.numbers.evidence import Share
from val_scout.dao.reads.events import casts, utility_hits
from val_scout.dao.reads.games import event_starts, games
from val_scout.schemas.enums import Side
from val_scout.schemas.map.maps import HitCell
from val_scout.services.matches.slices import games_in

if TYPE_CHECKING:
    from collections.abc import Iterator
    from datetime import datetime

    from val_scout.dao.store import Store
    from val_scout.services.matches.slices import Slice
    from val_scout.services.utility.stack import CastRound


class Round(NamedTuple):
    start: datetime
    event: str
    series: int
    cells: frozenset[int]


class LeagueRound(NamedTuple):
    start: datetime
    team: str
    cells: frozenset[int]


class Trial(NamedTuple):
    team: str
    series: int
    hit: int
    league_hit: int
    n: int


def trials(store: Store) -> Iterator[Trial]:
    begins = event_starts(store)
    mine: dict[tuple[str, str, str, str], list[Round]] = defaultdict(list)
    league: dict[tuple[str, str, str], list[LeagueRound]] = defaultdict(list)
    for g in games(store):
        for team in g.teams:
            cells: dict[tuple[int, str], set[int]] = defaultdict(set)
            for h in utility_hits(store, g.map).get((g.game, team), ()):
                if inside(h.u, h.v):
                    cells[h.round, h.ability].add(cell_at(h.u, h.v))
            used = {
                (c.round, c.side, c.ability) for c in casts(store, g.map).get((g.game, team), ())
            }
            for number, side, ability in sorted(used):
                if ability not in CLASS_OF:
                    continue
                there = frozenset(cells.get((number, ability), ()))
                found = Round(g.started_at, g.event_key, g.series, there)
                mine[team, g.map, side, ability].append(found)
                if there:
                    league[g.map, side, ability].append(LeagueRound(g.started_at, team, there))
    for (team, *key), found in mine.items():
        others = league.get(tuple(key), [])
        for event in sorted({r.event for r in found}, key=lambda e: (begins[e], e)):
            earlier = others[: bisect_left(others, begins[event], key=attrgetter("start"))]
            rivals = [(r.cells, r.team) for r in earlier if r.team != team]
            yield from _event(team, found, event, begins[event], rivals)


def _event(
    team: str,
    found: list[Round],
    event: str,
    cut: datetime,
    others: list[tuple[frozenset[int], str]],
) -> Iterator[Trial]:
    own = top_cells([(r.cells, r.series) for r in found if r.start < cut and r.cells])
    rival = league_cells(others)
    there = [r for r in found if r.event == event]
    if not own or not rival:
        return
    for series in sorted({r.series for r in there}):
        rounds = [r for r in there if r.series == series]
        yield Trial(
            team,
            series,
            sum(bool(r.cells & own) for r in rounds),
            sum(bool(r.cells & rival) for r in rounds),
            len(rounds),
        )


def build(store: Store, s: Slice, rounds: list[CastRound]) -> list[HitCell]:
    used = {(r.game, r.round, c.ability) for r in rounds for c in r.casts}
    totals = Counter((r.side, ability) for r in rounds for ability in {c.ability for c in r.casts})
    found = utility_hits(store, s.map or "")
    count = Counter(
        (side, ability, at)
        for g in games_in(store, s)
        for number, side, ability, at in {
            (h.round, h.side, h.ability, cell_at(h.u, h.v))
            for h in found.get((g.game, s.team), ())
            if inside(h.u, h.v) and (g.game, h.round, h.ability) in used
        }
    )
    return [
        HitCell(
            cell=at,
            side=Side(side),
            ability=ability,
            rounds=Share(count=n, total=totals[side, ability]),
        )
        for (side, ability, at), n in sorted(count.items())
    ]
