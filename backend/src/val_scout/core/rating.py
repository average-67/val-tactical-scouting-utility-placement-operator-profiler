import math
from bisect import bisect
from collections import defaultdict
from dataclasses import dataclass
from itertools import groupby, pairwise
from typing import TYPE_CHECKING, Any

if TYPE_CHECKING:
    from collections.abc import Iterator

# Chosen on the starter data's maps before July 2026: a squared error of 0.2009 against 0.2072 for
# wins alone with K 32 and no faster start.
START = 1500.0
K = 48.0
SETTLED = 5  # maps after which the extra step of a new team has halved
CARRY = 0.25
READY = 10
FIT_FROM = 100
TEXTBOOK = math.log(10) / 400
SINGULAR = 1e-12
NEWTON = 3
BANDS = (0.3, 0.4, 0.5, 0.6, 0.7)

CUTS = (0.0, *BANDS, 1.0)
BAND_KEYS = [f"{round(a * 100)}_{round(b * 100)}" for a, b in pairwise(CUTS)]


def band_of(p: float) -> str:
    return BAND_KEYS[bisect(BANDS, p)]


@dataclass
class Fit:
    scale: float = TEXTBOOK

    def p_first(self, gap: float) -> float:
        return 1 / (1 + math.exp(-self.scale * gap))

    def refit(self, gaps: list[float], first_won: list[bool]) -> None:
        for _ in range(NEWTON):
            gradient = hessian = 0.0
            for gap, won in zip(gaps, first_won, strict=True):
                p = self.p_first(gap)
                gradient += (won - p) * gap
                hessian += p * (1 - p) * gap * gap
            if hessian <= SINGULAR:
                return
            self.scale += gradient / hessian


class Ratings:
    def __init__(self) -> None:
        self.rating: dict[str, float] = defaultdict(lambda: START)
        self.games: dict[str, int] = defaultdict(int)
        self.wins: dict[str, int] = defaultdict(int)
        self.season: int | None = None
        self.gaps: list[float] = []
        self.first_won: list[bool] = []
        self.fit = Fit()

    @classmethod
    def stored(cls, teams: list[tuple[str, float, int, int]], fit: Fit) -> Ratings:
        out = cls()
        for team, rating, games, wins in teams:
            out.rating[team], out.games[team], out.wins[team] = rating, games, wins
        out.fit = fit
        return out

    def ready(self, first: str, second: str) -> bool:
        return min(self.games[first], self.games[second]) >= READY

    def won(self, team: str) -> float:
        return self.wins[team] / self.games[team] if self.games[team] else 0.0

    def gap(self, first: str, second: str) -> float:
        return self.rating[first] - self.rating[second]

    def p_first(self, first: str, second: str) -> float:
        return self.fit.p_first(self.gap(first, second))

    # a game without a season (0) starts no new season
    def enter(self, season: int) -> None:
        if not season:
            return
        if self.season is not None and season != self.season:
            for team, value in self.rating.items():
                self.rating[team] = START + CARRY * (value - START)
        self.season = season

    # `fits`: the map may set the scale (its source allows a fit); every map moves the ratings
    def add(
        self, first: str, second: str, *, first_won: bool, margin: float, fits: bool = True
    ) -> None:
        gap = self.gap(first, second)
        if fits:
            self.gaps.append(gap)
            self.first_won.append(first_won)
        # half plus the round margin: 13-11 moves a rating less than 13-3
        result = min(1.0, max(0.0, 0.5 + margin))
        move = K * (result - 1 / (1 + math.exp(-TEXTBOOK * gap)))
        self.rating[first] += move * (1 + 1 / (1 + self.games[first] / SETTLED))
        self.rating[second] -= move * (1 + 1 / (1 + self.games[second] / SETTLED))
        self.games[first] += 1
        self.games[second] += 1
        self.wins[first if first_won else second] += 1

    def refit(self) -> None:
        if len(self.gaps) >= FIT_FROM:
            self.fit.refit(self.gaps, self.first_won)


def _add(ratings: Ratings, g: dict[str, Any]) -> None:
    won = g["winner"] == g["first"]
    ratings.add(g["first"], g["second"], first_won=won, margin=g["margin"], fits=g["fits"])


@dataclass(frozen=True, slots=True)
class Called:
    game: str
    series: str
    season: int
    p_first: float
    first_won: bool
    ready: bool
    games: int
    record_first: bool  # the first team had won at least as large a share of its maps


def walk(results: list[dict[str, Any]]) -> Iterator[Called]:
    ratings = Ratings()
    for _, batch in groupby(results, key=lambda g: g["started_at"]):
        games = list(batch)
        ratings.enter(games[0]["season"])
        called = [
            Called(
                game=g["game"],
                series=g["series"],
                season=g["season"],
                p_first=ratings.p_first(g["first"], g["second"]),
                first_won=g["winner"] == g["first"],
                ready=ratings.ready(g["first"], g["second"]),
                games=min(ratings.games[g["first"]], ratings.games[g["second"]]),
                record_first=ratings.won(g["first"]) >= ratings.won(g["second"]),
            )
            for g in games
        ]
        yield from called
        for g in games:
            _add(ratings, g)
        ratings.refit()


def rated(results: list[dict[str, Any]]) -> Ratings:
    ratings = Ratings()
    for g in results:
        ratings.enter(g["season"])
        _add(ratings, g)
    ratings.refit()
    return ratings
