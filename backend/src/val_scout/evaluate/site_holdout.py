# Scored against the league's split in the same cell and the team's plain split over the map;
# multi-class Brier, only games before each event.

from collections import Counter, defaultdict
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core import callouts
from val_scout.core.evidence import Share
from val_scout.evaluate.bootstrap import Found, resampled
from val_scout.schemas.enums import HabitTest
from val_scout.schemas.evaluation import RepeatNote

if TYPE_CHECKING:
    from collections.abc import Iterable
    from datetime import datetime


class Row(NamedTuple):
    game: str
    series: str
    event: str
    at: datetime
    team: str
    map: str
    end: int
    area: str
    site: str


class Scored(NamedTuple):
    game: str
    brier: tuple[float, ...]  # served, league, plain, map split
    right: tuple[bool, ...]  # whether each one's likeliest site was the one planted


type Split = dict[str, float]


def _shrunk(counts: Counter[str], prior: float, base: Split) -> Split:
    n = sum(counts.values())
    return {s: (counts[s] + prior * p) / (n + prior) for s, p in base.items()}


def _brier(forecast: Split, site: str) -> float:
    return sum((p - (s == site)) ** 2 for s, p in forecast.items())


def _named(forecast: Split, site: str) -> bool:
    return max(sorted(forecast), key=lambda s: forecast[s]) == site


class Counts:
    def __init__(self) -> None:
        self.league_cell: dict[tuple, Counter[str]] = defaultdict(Counter)
        self.league_map: dict[str, Counter[str]] = defaultdict(Counter)
        self.team_cell: dict[tuple, Counter[str]] = defaultdict(Counter)
        self.team_map: dict[tuple, Counter[str]] = defaultdict(Counter)

    def add(self, r: Row) -> None:
        self.league_cell[r.map, r.end, r.area][r.site] += 1
        self.league_map[r.map][r.site] += 1
        self.team_cell[r.team, r.map, r.end, r.area][r.site] += 1
        self.team_map[r.team, r.map][r.site] += 1

    def score(self, r: Row, prior: float, least: int) -> Scored | None:
        sites = callouts.sites(r.map)
        lc = self.league_cell[r.map, r.end, r.area]
        tc = self.team_cell[r.team, r.map, r.end, r.area]
        if not sites or r.site not in sites or sum(tc.values()) < least or sum(lc.values()) < least:
            return None
        uniform = dict.fromkeys(sites, 1 / len(sites))
        map_split = _shrunk(self.league_map[r.map], 1, uniform)
        league = _shrunk(lc, 1, map_split)
        served = _shrunk(tc, prior, league)
        plain = _shrunk(self.team_map[r.team, r.map], prior, map_split)
        forecasts = (served, league, plain, map_split)
        return Scored(
            r.game,
            tuple(_brier(f, r.site) for f in forecasts),
            tuple(_named(f, r.site) for f in forecasts),
        )


def scored(rows: Iterable[Row], prior: float, least: int) -> dict[str, list[Scored]]:
    played = sorted(rows, key=lambda row: (row.at, row.game, row.team, row.end, row.area))
    first: dict[str, datetime] = {}
    for r in played:
        first[r.event] = min(first.get(r.event, r.at), r.at)
    by_event: dict[str, list[Row]] = defaultdict(list)
    for r in played:
        by_event[r.event].append(r)
    counts = Counts()
    out: dict[str, list[Scored]] = defaultdict(list)  # by series
    seen = 0
    for event, cut in sorted(first.items(), key=lambda e: (e[1], e[0])):
        while seen < len(played) and played[seen].at < cut:
            counts.add(played[seen])
            seen += 1
        for r in by_event[event]:
            if (found := counts.score(r, prior, least)) is not None:
                out[r.series].append(found)
    return out


def _skill(by_series: dict[str, list[Scored]], test: int, base: int) -> Found:
    pairs = {
        s: (sum(r.brier[test] for r in found), sum(r.brier[base] for r in found))
        for s, found in by_series.items()
    }

    def skill(chosen: list[tuple[float, float]]) -> float | None:
        ref = sum(b for _, b in chosen)
        return 1 - sum(t for t, _ in chosen) / ref if ref else None

    return resampled(pairs, skill)


def _note(by_series: dict[str, list[Scored]], test: int, base: int) -> RepeatNote:
    found = _skill(by_series, test, base)
    rounds = [r for rs in by_series.values() for r in rs]
    return RepeatNote(
        statistic=HabitTest.brier_skill,
        maps=len({r.game for r in rounds}),
        teams=0,
        value=found.value,
        low=found.low,
        high=found.high,
        baseline=None,
        hit=Share(count=sum(r.right[test] for r in rounds), total=len(rounds)),
        league=Share(count=sum(r.right[base] for r in rounds), total=len(rounds)),
    )


def holdout(
    rows: Iterable[Row], prior: float, least: int
) -> tuple[RepeatNote, RepeatNote, RepeatNote]:
    by_series = scored(rows, prior, least)
    return _note(by_series, 0, 1), _note(by_series, 0, 2), _note(by_series, 1, 3)
