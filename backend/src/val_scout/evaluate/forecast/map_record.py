from collections import defaultdict
from itertools import groupby
from operator import attrgetter
from typing import TYPE_CHECKING

from val_scout.dao.reads.games import games
from val_scout.evaluate.base.bootstrap import share_gain
from val_scout.evaluate.base.notes import feature_note, judged, repeat_note
from val_scout.evaluate.base.study import Study
from val_scout.schemas.checks.evaluation import FeatureNote
from val_scout.schemas.enums import AccuracyKind, HabitTest

if TYPE_CHECKING:
    from collections.abc import Iterable

    from val_scout.dao.reads.games import Game
    from val_scout.dao.store import Store

LEAST = 3
LAST = 20
LABEL = (
    "the team with the better record on the map wins it, against the team with the better record "
    "over all maps (3+ earlier maps of each on the map, the last 20)"
)
HALF = 0.5


def _rate(found: list[bool]) -> float:
    return sum(found) / len(found)


def score(played: Iterable[Game]) -> FeatureNote:
    overall: dict[str, list[bool]] = defaultdict(list)
    on_map: dict[tuple[str, str], list[bool]] = defaultdict(list)
    out: dict[int, list[float]] = defaultdict(lambda: [0, 0, 0, 0])
    ordered = sorted(played, key=attrgetter("started_at", "game"))
    for _, group in groupby(ordered, key=attrgetter("started_at")):
        together = list(group)
        for g in together:
            a, b = g.teams
            mine, theirs = on_map[a, g.map][-LAST:], on_map[b, g.map][-LAST:]
            if min(len(mine), len(theirs)) < LEAST:
                continue
            row = out[g.series]
            for at, gap in enumerate(
                (_rate(mine) - _rate(theirs), _rate(overall[a]) - _rate(overall[b]))
            ):
                row[2 * at] += HALF if not gap else float((gap > 0) == (g.winner == a))
                row[2 * at + 1] += 1
        for g in together:
            for team in g.teams:
                overall[team].append(g.winner == team)
                on_map[team, g.map].append(g.winner == team)
    found = share_gain(out).without_p()
    maps = sum(int(row[1]) for row in out.values())
    note = repeat_note(HabitTest.share_gain, found, teams=0, maps=maps)
    return judged(feature_note(note, AccuracyKind.overview_record, LABEL))


class MapRecord(Study[FeatureNote]):
    name = "map_record"

    def run(self, store: Store) -> FeatureNote:
        return score(games(store))
