from collections import defaultdict
from typing import TYPE_CHECKING

from val_scout.core.evidence import Evidence, Rate
from val_scout.core.rules import CARD_HOLDS_TEST, CONCENTRATION_TEST, REVIEW_LINES_TEST
from val_scout.evaluate.bootstrap import resampled
from val_scout.evaluate.family import settle
from val_scout.schemas.enums import HabitTest, Unit
from val_scout.schemas.evaluation import FeatureNote

if TYPE_CHECKING:
    from val_scout.evaluate.bootstrap import Found
    from val_scout.services.ledger import Ledger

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


def _note(key: str, found: Found | None, hit: Rate | None, league: Rate | None) -> FeatureNote:
    return FeatureNote(
        key=key,
        label=LABELS[key],
        statistic=HabitTest.share_gain,
        maps=0,
        teams=len(found.teams) if found else 0,
        value=found.value if found else None,
        low=found.low if found else None,
        high=found.high if found else None,
        baseline=None,
        p=found.p if found else None,
        evidence=Evidence.untested,
        hit=hit,
        league=league,
    )


def _mean(pairs: list[tuple[float, int]]) -> float:
    return sum(g for g, _ in pairs) / sum(c for _, c in pairs)


def _lines(ledger: Ledger) -> FeatureNote:
    by_series: dict[str, tuple[float, int]] = defaultdict(lambda: (0.0, 0))
    hits = total = 0
    expected = 0.0
    for line in ledger.lines():
        gain, count = by_series[line.series]
        guess = line.league_x / line.league_n
        by_series[line.series] = (gain + line.held - guess, count + 1)
        hits += line.held
        total += 1
        expected += guess
    found = resampled(by_series, _mean) if by_series else None
    return _note(
        REVIEW_LINES_TEST,
        found,
        Rate(x=hits, n=total, unit=Unit.lines) if total else None,
        Rate(x=round(expected), n=total, unit=Unit.lines) if total else None,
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
        if passed and n >= 10:  # noqa: PLR2004
            gain, count = by_team[team]
            by_team[team] = (gain + hit - x / n, count + 1)
            hits += hit
            total += 1
    fx = sum(v[0] for v in failed.values())
    fn = sum(v[1] for v in failed.values())
    found = resampled(by_team, _mean) if by_team else None
    return _note(
        CONCENTRATION_TEST,
        found,
        Rate(x=hits, n=total, unit=Unit.spots) if total else None,
        Rate(x=fx, n=fn, unit=Unit.spots) if fn else None,
    )


def _cards(ledger: Ledger) -> FeatureNote:
    rows = list(ledger.cards())
    stale = [hit for _, holds, hit in rows if not holds]
    if not stale or len(stale) == len(rows):
        return _note(CARD_HOLDS_TEST, None, None, None)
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
        resampled(by_team, _mean),
        Rate(x=hits, n=total, unit=Unit.cards),
        Rate(x=sum(stale), n=len(stale), unit=Unit.cards),
    )


def holdout(ledger: Ledger) -> list[FeatureNote]:
    return settle([_lines(ledger), _concentration(ledger), _cards(ledger)])
