from collections import defaultdict
from typing import TYPE_CHECKING

from val_scout.core.rules import CARD_HOLDS_TEST, CONCENTRATION_TEST, REVIEW_LINES_TEST
from val_scout.evaluate.base.bootstrap import NOTHING, Found, ratio, resampled
from val_scout.evaluate.base.family import settle
from val_scout.evaluate.base.notes import feature_note, repeat_note
from val_scout.evaluate.base.study import Study
from val_scout.schemas.checks.evaluation import FeatureNote
from val_scout.schemas.enums import HabitTest
from val_scout.services.matches.ledger import Ledger

if TYPE_CHECKING:
    from val_scout.dao.store import Store

LABELS = {
    REVIEW_LINES_TEST: "a line of the sheet (a spot with 6+ rounds from 3+ series and 25%+ of the "
    "side's rounds before the series) is used in the played map, against the share of other "
    "teams' earlier maps on the map and side that use the same spot (sheet lines, series)",
    CONCENTRATION_TEST: "a spot that passes the drop-one-series gate (no series over half of its "
    "rounds, 4+ rounds from 2+ series after dropping the largest) is used again in the next "
    "event, against spots that fail it with as many rounds (spots, teams)",
    CARD_HOLDS_TEST: "a card the newer event still shows (the spot's rate at least half of the "
    "older rate) is shown again in the event after, against cards the newer event does not show "
    "(cards, teams)",
}
BUCKETS = (8, 12)
LEAST_FAILED = 10


def _note(key: str, found: Found) -> FeatureNote:
    note = repeat_note(HabitTest.share_gain, found, teams=len(found.teams))
    return feature_note(note, key, LABELS[key])


def _lines(ledger: Ledger) -> FeatureNote:
    by_series: dict[int, tuple[float, int]] = defaultdict(lambda: (0.0, 0))
    hits = total = 0
    expected = 0.0
    for line in ledger.lines():
        gain, count = by_series[line.series]
        guess = line.league_x / line.league_n
        by_series[line.series] = (gain + line.held - guess, count + 1)
        hits += line.held
        total += 1
        expected += guess
    return _note(
        REVIEW_LINES_TEST,
        resampled(by_series, ratio).with_counts((hits, total, round(expected), total)),
    )


def _bucket(rounds: int) -> int:
    return sum(rounds > cut for cut in BUCKETS)


def _concentration(ledger: Ledger) -> FeatureNote:
    rows = list(ledger.concentrations())
    failed: dict[int, list[int]] = defaultdict(lambda: [0, 0])
    for _, passed, rounds, hit in rows:
        if not passed:
            failed[_bucket(rounds)][0] += hit
            failed[_bucket(rounds)][1] += 1
    by_team: dict[str, tuple[float, int]] = defaultdict(lambda: (0.0, 0))
    hits = total = 0
    for team, passed, rounds, hit in rows:
        x, n = failed[_bucket(rounds)]
        if passed and n >= LEAST_FAILED:
            gain, count = by_team[team]
            by_team[team] = (gain + hit - x / n, count + 1)
            hits += hit
            total += 1
    fx = sum(v[0] for v in failed.values())
    fn = sum(v[1] for v in failed.values())
    return _note(
        CONCENTRATION_TEST,
        resampled(by_team, ratio).with_counts((hits, total, fx, fn)),
    )


def _cards(ledger: Ledger) -> FeatureNote:
    rows = list(ledger.cards())
    stale = [hit for _, holds, hit in rows if not holds]
    if not stale or len(stale) == len(rows):
        return _note(CARD_HOLDS_TEST, NOTHING)
    rate = sum(stale) / len(stale)
    by_team: dict[str, tuple[float, int]] = defaultdict(lambda: (0.0, 0))
    hits = total = 0
    for team, holds, hit in rows:
        if holds:
            gain, count = by_team[team]
            by_team[team] = (gain + hit - rate, count + 1)
            hits += hit
            total += 1
    return _note(
        CARD_HOLDS_TEST,
        resampled(by_team, ratio).with_counts((hits, total, sum(stale), len(stale))),
    )


class Review(Study[list[FeatureNote]]):
    name = "review"

    def run(self, store: Store) -> list[FeatureNote]:
        ledger = Ledger(store)
        return settle([_lines(ledger), _concentration(ledger), _cards(ledger)])
