from collections import Counter, defaultdict
from itertools import groupby
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.agents.abilities import CLASS_OF
from val_scout.core.map.callouts import near
from val_scout.core.map.floor import cell_at, inside
from val_scout.core.numbers.order import ranked
from val_scout.dao.reads.events import casts, utility_hits
from val_scout.dao.reads.games import games
from val_scout.evaluate.base.bootstrap import share_gain
from val_scout.evaluate.base.notes import feature_note, judged, repeat_note
from val_scout.evaluate.base.study import Study
from val_scout.schemas.checks.evaluation import FeatureNote
from val_scout.schemas.enums import AccuracyKind, HabitTest

if TYPE_CHECKING:
    from collections.abc import Hashable, Iterable
    from datetime import datetime

    from val_scout.dao.store import Store

PRIOR = 10
LEAGUE_LEAST = 10
TEAM_LEAST = 3
HIT_CELLS = 3
CAST_AREAS = 1
HITS_LABEL = (
    "a team's 3 cells where an ability hit enemies most on a map and side, its rounds counted with "
    "10 of all other teams', against the other teams' 3 cells: a later round with the ability cast "
    "hits one of them"
)
CASTS_LABEL = (
    "the area a team throws an ability from most on a map and side, its rounds counted with 10 of "
    "all other teams', against the other teams' area: a later round casts it there"
)


class Thrown(NamedTuple):
    series: int
    at: datetime
    team: str
    spot: tuple[str, str, str]
    places: frozenset[Hashable]


class Tally:
    def __init__(self) -> None:
        self.rounds = 0
        self.places: Counter[Hashable] = Counter()


def _top(mine: Tally, others: Counter[Hashable], n_others: int, size: int) -> set[Hashable]:
    scores = {p: mine.places[p] + PRIOR * others[p] / n_others for p in {*others, *mine.places}}
    return {p for p, _ in sorted(scores.items(), key=lambda s: (-s[1], str(s[0])))[:size]}


def walk(thrown: Iterable[Thrown], size: int) -> dict[int, list[int]]:
    found = list(thrown)
    starts: dict[int, datetime] = {}
    for r in found:
        starts[r.series] = min(starts.get(r.series, r.at), r.at)
    league: dict[tuple[str, str, str], Tally] = defaultdict(Tally)
    teams: dict[tuple[str, tuple[str, str, str]], Tally] = defaultdict(Tally)
    out: dict[int, list[int]] = defaultdict(lambda: [0, 0, 0, 0])
    ordered = sorted(found, key=lambda r: (starts[r.series], r.series))
    for _, group in groupby(ordered, key=lambda r: starts[r.series]):
        together = list(group)
        for r in together:
            mine, everyone = teams[r.team, r.spot], league[r.spot]
            n_others = everyone.rounds - mine.rounds
            if n_others < LEAGUE_LEAST or mine.rounds < TEAM_LEAST:
                continue
            others = everyone.places - mine.places
            row = out[r.series]
            row[0] += not r.places.isdisjoint(_top(mine, others, n_others, size))
            row[1] += 1
            row[2] += not r.places.isdisjoint(p for p, _ in ranked(others, size))
            row[3] += 1
        for r in together:
            if r.places:
                for tally in (league[r.spot], teams[r.team, r.spot]):
                    tally.rounds += 1
                    tally.places.update(r.places)
    return out


def thrown_in(store: Store) -> tuple[list[Thrown], list[Thrown]]:
    hit_rounds: list[Thrown] = []
    cast_rounds: list[Thrown] = []
    for g in games(store):
        for team in g.teams:
            cells: dict[tuple[int, str], set[int]] = defaultdict(set)
            for h in utility_hits(store, g.map).get((g.game, team), ()):
                if inside(h.u, h.v):
                    cells[h.round, h.ability].add(cell_at(h.u, h.v))
            used: dict[tuple[int, str, str], set[str]] = defaultdict(set)
            for c in casts(store, g.map).get((g.game, team), ()):
                if c.ability not in CLASS_OF:
                    continue
                areas = used[c.round, c.side, c.ability]
                if c.t >= 0 and c.slot != "passive" and inside(c.u, c.v):
                    areas.add(near(g.map, cell_at(c.u, c.v)) or "")
            for (number, side, ability), areas in sorted(used.items()):
                spot = (g.map, side, ability)
                there = frozenset(cells.get((number, ability), ()))
                hit_rounds.append(Thrown(g.series, g.started_at, team, spot, there))
                if areas:
                    there = frozenset(areas)
                    cast_rounds.append(Thrown(g.series, g.started_at, team, spot, there))
    return hit_rounds, cast_rounds


def _note(rows: dict[int, list[int]], key: AccuracyKind, label: str) -> FeatureNote:
    found = share_gain(rows)
    note = repeat_note(HabitTest.share_gain, found.without_p(), teams=0)
    return judged(feature_note(note, key, label))


class UtilityPlaces(Study[list[FeatureNote]]):
    name = "utility_places"
    hackathon_only = True

    def run(self, store: Store) -> list[FeatureNote]:
        hit, cast = thrown_in(store)
        return [
            _note(walk(hit, HIT_CELLS), AccuracyKind.utility_hit_cells, HITS_LABEL),
            _note(walk(cast, CAST_AREAS), AccuracyKind.maps_utility, CASTS_LABEL),
        ]
