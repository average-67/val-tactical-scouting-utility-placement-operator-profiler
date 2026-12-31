from collections import defaultdict
from itertools import groupby
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.numbers.evidence import Evidence
from val_scout.dao.reads.games import games_by_id
from val_scout.evaluate.base.bootstrap import Found, brier, resampled, share_gain, skill
from val_scout.evaluate.base.notes import feature_note, repeat_note
from val_scout.schemas.enums import HabitTest

if TYPE_CHECKING:
    from collections.abc import Iterable, Mapping
    from datetime import datetime

    from val_scout.dao.reads.evaluation import Hits, Unit
    from val_scout.dao.store import Store
    from val_scout.schemas.checks.evaluation import FeatureNote

LEAGUE_LEAST = 50
LEAST = 20

type Rounds = Mapping[tuple[int, str], tuple[int, int]]


class Chance(NamedTuple):
    game: int
    series: int
    at: datetime
    team: str
    who: str
    unit: str
    cell: str
    x: int
    n: int


class Compared(NamedTuple):
    direction: Found
    rate: Found
    offset: Found
    strength: Found
    teams: set[str]
    games: set[int]


def chance(u: Unit, who: str, unit: str, cell: str, hits: Hits) -> Chance:
    return Chance(u.game, u.series, u.at, u.team, who, unit, cell, *hits)


def rounds_of(store: Store) -> Rounds:
    return {
        (game, team): (g.rounds_won(team), g.rounds_won(team) + g.rounds_lost(team))
        for game, g in games_by_id(store).items()
        for team in g.teams
    }


class _Walk:
    def __init__(self, prior: int, rounds: Rounds) -> None:
        self.prior, self.rounds = prior, rounds
        self.league: dict[str, list[int]] = defaultdict(lambda: [0, 0])
        self.off: dict[str, list[float]] = defaultdict(lambda: [0.0, 0])
        self.mine: dict[str, list[int]] = defaultdict(lambda: [0, 0])
        self.record: dict[str, list[int]] = defaultdict(lambda: [0, 0])
        self.counted: set[tuple[int, str]] = set()
        self.shares: dict[int, list[float]] = defaultdict(lambda: [0, 0, 0, 0])
        self.strong: dict[int, list[int]] = defaultdict(lambda: [0, 0, 0, 0])
        self.rate: dict[int, list[float]] = defaultdict(lambda: [0.0, 0.0])
        self.offset: dict[int, list[float]] = defaultdict(lambda: [0.0, 0.0])
        self.teams: set[str] = set()
        self.games: set[int] = set()

    def score(self, c: Chance) -> None:
        x_league, n_league = self.league[c.cell]
        if not c.n or n_league < LEAGUE_LEAST:
            return
        base = x_league / n_league
        x_mine, n_mine = self.mine[c.unit]
        if n_mine >= LEAST:
            self._forecast(self.rate, c, (x_mine + self.prior * base) / (n_mine + self.prior), base)
        gap, seen = self.off[c.who]
        if seen < LEAST:
            return
        self._forecast(self.offset, c, min(1.0, max(0.0, base + gap / (seen + self.prior))), base)
        if not gap:
            return
        up = gap > 0
        won = c.x if up else c.n - c.x
        row = self.shares[c.series]
        guess = base * c.n if up else c.n - base * c.n
        for i, value in enumerate((won, c.n, guess, c.n)):
            row[i] += value
        x, n = self.record[c.team]
        stronger = self.strong[c.series]
        for i, value in enumerate((won, c.n, c.x if 2 * x > n else c.n - c.x, c.n)):
            stronger[i] += value
        self.teams.add(c.team)
        self.games.add(c.game)

    @staticmethod
    def _forecast(into: dict[int, list[float]], c: Chance, p: float, base: float) -> None:
        own, ref = into[c.series]
        into[c.series] = [own + brier(p, c.x, c.n), ref + brier(base, c.x, c.n)]

    def learn(self, c: Chance) -> None:
        league = self.league[c.cell]
        if league[1]:
            gap = self.off[c.who]
            gap[0] += c.x - league[0] / league[1] * c.n
            gap[1] += c.n
        for total in (league, self.mine[c.unit]):
            total[0] += c.x
            total[1] += c.n
        if (c.game, c.team) not in self.counted and (c.game, c.team) in self.rounds:
            self.counted.add((c.game, c.team))
            record = self.record[c.team]
            record[0] += self.rounds[c.game, c.team][0]
            record[1] += self.rounds[c.game, c.team][1]


def compare(chances: Iterable[Chance], prior: int, rounds: Rounds) -> Compared:
    found = list(chances)
    starts: dict[int, datetime] = {}
    for c in found:
        starts[c.series] = min(starts.get(c.series, c.at), c.at)
    walk = _Walk(prior, rounds)
    ordered = sorted(found, key=lambda f: (starts[f.series], f.series, f.at, f.game, f.unit))
    for _, group in groupby(ordered, key=lambda f: starts[f.series]):
        together = list(group)
        for c in together:
            walk.score(c)
        for c in together:
            walk.learn(c)
    rate, offset = (
        resampled({k: (v[0], v[1]) for k, v in into.items() if v[1]}, skill)
        for into in (walk.rate, walk.offset)
    )
    direction = share_gain(walk.shares)
    return Compared(direction, rate, offset, share_gain(walk.strong), walk.teams, walk.games)


def _above(found: Found) -> bool:
    return found.low is not None and found.low > 0


def verdict(compared: Compared, key: str, label: str, *, offset: bool = False) -> FeatureNote:
    note = repeat_note(
        HabitTest.share_gain,
        compared.direction,
        teams=len(compared.teams),
        maps=len(compared.games),
    )
    holds = _above(compared.direction) and (
        _above(compared.rate) or (offset and _above(compared.offset))
    )
    evidence = (
        Evidence.untested
        if compared.direction.value is None
        else Evidence.repeats
        if holds
        else Evidence.history
    )
    return feature_note(note, key, label).model_copy(
        update={"evidence": evidence, "strong_teams": holds and not _above(compared.strength)}
    )
