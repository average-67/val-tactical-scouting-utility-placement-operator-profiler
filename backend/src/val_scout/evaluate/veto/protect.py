from collections import defaultdict
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.rules import (
    PROTECT_BEST_LEAST,
    PROTECT_BEST_TEST,
    PROTECT_PLAYED_LEAST,
    PROTECT_PLAYED_TEST,
)
from val_scout.dao.reads.evaluation import units
from val_scout.dao.reads.rounds import veto_steps
from val_scout.evaluate.base.bootstrap import ratio, resampled
from val_scout.evaluate.base.family import settle
from val_scout.evaluate.base.notes import feature_note, repeat_note
from val_scout.evaluate.base.study import Study
from val_scout.schemas.checks.evaluation import FeatureNote
from val_scout.schemas.enums import HabitTest
from val_scout.services.veto.protect import best_win_rate, first_bans_of, most_played

if TYPE_CHECKING:
    from collections.abc import Iterable
    from datetime import datetime

    from val_scout.dao.store import Store

LABELS = {
    PROTECT_BEST_TEST: "opponent's first ban hits the team's best map by win rate, against the "
    "league's first-ban rate of that map (leave one series out)",
    PROTECT_PLAYED_TEST: "opponent's first ban hits the team's most played map, against the "
    "league's first-ban rate of that map (leave one series out)",
}


class Result(NamedTuple):
    team: str
    series: int
    at: datetime
    map: str
    won: bool


class Step(NamedTuple):
    series: int
    team: str | None
    action: str
    map: str


class Series:
    def __init__(self, results: Iterable[Result], steps: Iterable[Step]) -> None:
        self.played = sorted(results, key=lambda p: (p.at, p.series, p.team, p.map))
        self.pools: dict[int, set[str]] = defaultdict(set)
        by_series: dict[int, list[tuple[str | None, str, str]]] = defaultdict(list)
        for s in steps:
            self.pools[s.series].add(s.map)
            by_series[s.series].append((s.team, s.action, s.map))
        found = {series: first_bans_of(listed) for series, listed in by_series.items()}
        self.first = {series: bans for series, bans in found.items() if bans}
        self.started: dict[int, datetime] = {}
        self.teams: dict[int, set[str]] = defaultdict(set)
        self.by_team: dict[str, list[Result]] = defaultdict(list)
        for r in self.played:
            self.started.setdefault(r.series, r.at)
            self.teams[r.series].add(r.team)
            self.by_team[r.team].append(r)
        self.slots: dict[str, int] = defaultdict(int)
        for found in self.first.values():
            for _, m in found:
                self.slots[m] += 1
        self.total = sum(self.slots.values())

    def record(self, team: str, series: int) -> dict[str, tuple[int, int]]:
        record: dict[str, tuple[int, int]] = defaultdict(lambda: (0, 0))
        for r in self.by_team[team]:
            if r.at < self.started[series] and r.map in self.pools[series]:
                won, count = record[r.map]
                record[r.map] = (won + r.won, count + 1)
        return record

    def league(self, series: int, top: str) -> float:
        own = sum(m == top for _, m in self.first[series])
        return (self.slots[top] - own) / (self.total - len(self.first[series]))

    def rows(self) -> dict[str, list[tuple[int, int, float]]]:
        rows: dict[str, list[tuple[int, int, float]]] = {
            PROTECT_BEST_TEST: [],
            PROTECT_PLAYED_TEST: [],
        }
        for series in sorted(self.first):
            if self.total == len(self.first[series]):
                continue
            for team in sorted(self.teams.get(series, ())):
                faced = [m for t, m in self.first[series] if t != team]
                if not faced:
                    continue
                record = self.record(team, series)
                picks = {
                    PROTECT_BEST_TEST: best_win_rate(record, PROTECT_BEST_LEAST),
                    PROTECT_PLAYED_TEST: most_played(record, PROTECT_PLAYED_LEAST),
                }
                for key, top in picks.items():
                    if top is not None:
                        rows[key].append((series, int(faced[0] == top), self.league(series, top)))
        return rows


def holdout(results: Iterable[Result], steps: Iterable[Step]) -> list[FeatureNote]:
    return [_note(key, found) for key, found in Series(results, steps).rows().items()]


def _note(key: str, found: list[tuple[int, int, float]]) -> FeatureNote:
    by_series: dict[int, tuple[float, int]] = defaultdict(lambda: (0.0, 0))
    for series, hit, league in found:
        gain, count = by_series[series]
        by_series[series] = (gain + hit - league, count + 1)
    hits = sum(h for _, h, _ in found)
    expected = round(sum(lg for *_, lg in found))
    note = repeat_note(
        HabitTest.share_gain,
        resampled(by_series, ratio).with_counts((hits, len(found), expected, len(found))),
        teams=0,
    )
    return feature_note(note, key, LABELS[key])


class Protect(Study[list[FeatureNote]]):
    name = "protect"

    def run(self, store: Store) -> list[FeatureNote]:
        results = [Result(u.team, u.series, u.at, u.map, u.won) for u in units(store)]
        steps = [
            Step(series, team, action, m)
            for series, listed in veto_steps(store).items()
            for team, action, m in listed
        ]
        return settle(holdout(results, steps))
