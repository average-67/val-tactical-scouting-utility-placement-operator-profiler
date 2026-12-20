from collections import defaultdict
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.evidence import Evidence, Rate
from val_scout.core.rules import (
    PROTECT_BEST_LEAST,
    PROTECT_BEST_TEST,
    PROTECT_PLAYED_LEAST,
    PROTECT_PLAYED_TEST,
)
from val_scout.evaluate.bootstrap import Found, resampled
from val_scout.schemas.enums import HabitTest, Unit
from val_scout.schemas.evaluation import FeatureNote
from val_scout.services.protect import best_win_rate, most_played

if TYPE_CHECKING:
    from collections.abc import Iterable
    from datetime import datetime

LABELS = {
    PROTECT_BEST_TEST: "opponent's first ban hits the team's best map by win rate, against the "
    "league's first-ban rate of that map (leave one series out)",
    PROTECT_PLAYED_TEST: "opponent's first ban hits the team's most played map, against the "
    "league's first-ban rate of that map (leave one series out)",
}


class Result(NamedTuple):
    team: str
    series: str
    at: datetime
    map: str
    won: bool


class Step(NamedTuple):
    series: str
    team: str | None
    action: str
    map: str


def _first_bans(steps: Iterable[Step]) -> dict[str, list[tuple[str, str]]]:
    out: dict[str, list[tuple[str, str]]] = defaultdict(list)
    seen: dict[str, set[str]] = defaultdict(set)
    for s in steps:
        if s.action == "ban" and s.team and s.team not in seen[s.series]:
            seen[s.series].add(s.team)
            out[s.series].append((s.team, s.map))
    return out


class Series:
    def __init__(self, results: Iterable[Result], steps: Iterable[Step]) -> None:
        self.played = sorted(results, key=lambda p: (p.at, p.series, p.team, p.map))
        self.pools: dict[str, set[str]] = defaultdict(set)
        listed = list(steps)
        for s in listed:
            self.pools[s.series].add(s.map)
        self.first = _first_bans(listed)
        self.started: dict[str, datetime] = {}
        self.teams: dict[str, set[str]] = defaultdict(set)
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

    def record(self, team: str, series: str) -> dict[str, tuple[int, int]]:
        record: dict[str, tuple[int, int]] = defaultdict(lambda: (0, 0))
        for r in self.by_team[team]:
            if r.at < self.started[series] and r.map in self.pools[series]:
                won, count = record[r.map]
                record[r.map] = (won + r.won, count + 1)
        return record

    def league(self, series: str, top: str) -> float:
        own = sum(m == top for _, m in self.first[series])
        return (self.slots[top] - own) / (self.total - len(self.first[series]))

    def rows(self) -> dict[str, list[tuple[str, int, float]]]:
        rows: dict[str, list[tuple[str, int, float]]] = {
            PROTECT_BEST_TEST: [],
            PROTECT_PLAYED_TEST: [],
        }
        for series in sorted(self.first):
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


def _note(key: str, found: list[tuple[str, int, float]]) -> FeatureNote:
    by_series: dict[str, tuple[float, int]] = defaultdict(lambda: (0.0, 0))
    for series, hit, league in found:
        gain, count = by_series[series]
        by_series[series] = (gain + hit - league, count + 1)

    def gain(pairs: list[tuple[float, int]]) -> float:
        return sum(g for g, _ in pairs) / sum(c for _, c in pairs)

    result: Found | None = resampled(by_series, gain) if found else None
    hits = sum(h for _, h, _ in found)
    return FeatureNote(
        key=key,
        label=LABELS[key],
        statistic=HabitTest.share_gain,
        maps=0,
        teams=0,
        value=result.value if result else None,
        low=result.low if result else None,
        high=result.high if result else None,
        baseline=None,
        p=result.p if result else None,
        evidence=Evidence.untested,
        hit=Rate(x=hits, n=len(found), unit=Unit.series) if found else None,
        league=Rate(x=round(sum(lg for *_, lg in found)), n=len(found), unit=Unit.series)
        if found
        else None,
    )
