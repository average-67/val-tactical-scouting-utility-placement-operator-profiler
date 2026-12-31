from collections import Counter, defaultdict
from operator import attrgetter
from typing import TYPE_CHECKING

from val_scout.core.numbers.order import ranked
from val_scout.core.rules import shrink_of
from val_scout.dao.reads.evaluation import units
from val_scout.evaluate.base.bootstrap import Found, brier, resampled, share_gain, skill, spearman
from val_scout.evaluate.base.notes import habit_note, team_note
from val_scout.evaluate.base.study import Study
from val_scout.evaluate.habits.habit_rounds import by_side
from val_scout.schemas.enums import HabitKey, HabitTest, Side
from val_scout.services.rounds.habits import comps

if TYPE_CHECKING:
    from collections.abc import Hashable, Iterable, Mapping

    from val_scout.dao.reads.evaluation import Unit
    from val_scout.dao.store import Store
    from val_scout.schemas.checks.evaluation import HabitNote

LEAST = 60

type Pair = tuple[int, str]
type Half = tuple[int, int]
type Shares = tuple[int, int, int, int]


def games_by_team(found: Iterable[Unit]) -> dict[str, set[int]]:
    out: dict[str, set[int]] = defaultdict(set)
    for u in found:
        out[u.team].add(u.game)
    return out


def later_games(found: Iterable[Unit]) -> set[Pair]:
    by_team: dict[str, list[Unit]] = defaultdict(list)
    for u in found:
        by_team[u.team].append(u)
    out: set[Pair] = set()
    for played in by_team.values():
        played.sort(key=attrgetter("at", "game"))
        out.update(u.pair for u in played[len(played) // 2 :])
    return out


def correlation(
    halves: Mapping[str, tuple[Half, Half]], least: int = LEAST, prior: int = 0
) -> Found:
    league_x = sum(a[0] for a, _ in halves.values())
    league_n = sum(a[1] for a, _ in halves.values())
    rate = league_x / league_n if league_n else 0.0
    pairs: dict[str, tuple[float, float]] = {
        team: ((xa + prior * rate) / (na + prior), xb / nb)
        for team, ((xa, na), (xb, nb)) in halves.items()
        if na >= least and nb >= least
    }
    return resampled(pairs, spearman)


def brier_skill[C: Hashable](
    cells: Mapping[str, Mapping[C, tuple[Half, Half]]], prior: int
) -> Found:
    league: dict[C, Counter[str]] = defaultdict(Counter)
    for found in cells.values():
        for cell, ((x, n), _) in found.items():
            league[cell].update(x=x, n=n)
    scores = {}
    for team, found in cells.items():
        own = base = 0.0
        for cell, ((xa, na), (xb, nb)) in found.items():
            if not nb or not league[cell]["n"]:
                continue
            rate = league[cell]["x"] / league[cell]["n"]
            own += brier((xa + prior * rate) / (na + prior), xb, nb)
            base += brier(rate, xb, nb)
        if base:
            scores[team] = (own, base)
    return resampled(scores, skill)


class Halves:
    def __init__(self, store: Store) -> None:
        self.store = store
        self.later = later_games(units(store))
        self.games = games_by_team(units(store))

    def correlated(self, key: HabitKey, side: Side | None = None) -> HabitNote:
        out: dict[str, list[list[int]]] = defaultdict(lambda: [[0, 0], [0, 0]])
        for unit, played, (x, n) in by_side(self.store, key):
            if side in {None, played}:
                half = out[unit.team][unit.pair in self.later]
                half[0] += x
                half[1] += n
        halves = {t: ((a[0], a[1]), (b[0], b[1])) for t, (a, b) in out.items()}
        found = correlation(halves, prior=shrink_of(key, side))
        note = team_note(HabitTest.correlation, found.without_p(), self.games)
        return habit_note(key, side, note)

    def skilled(self, key: HabitKey) -> HabitNote:
        out: dict[str, dict[tuple[str, str], list[list[int]]]] = defaultdict(
            lambda: defaultdict(lambda: [[0, 0], [0, 0]])
        )
        for unit, side, (x, n) in by_side(self.store, key):
            half = out[unit.team][unit.map, side][unit.pair in self.later]
            half[0] += x
            half[1] += n
        cells = {
            t: {c: ((a[0], a[1]), (b[0], b[1])) for c, (a, b) in found.items()}
            for t, found in out.items()
        }
        found = brier_skill(cells, shrink_of(key))
        note = team_note(HabitTest.brier_skill, found.without_p(), self.games)
        return habit_note(key, None, note)

    def comps(self) -> HabitNote:
        found = [(u, comp) for u in units(self.store) if (comp := comps(self.store).get(u.pair))]
        team_top: dict[tuple[str, str], Counter[str]] = defaultdict(Counter)
        league_top: dict[str, Counter[str]] = defaultdict(Counter)
        for u, comp in found:
            if u.pair not in self.later:
                team_top[u.team, u.map][comp] += 1
                league_top[u.map][comp] += 1
        out: dict[str, Shares] = defaultdict(lambda: (0, 0, 0, 0))
        for u, comp in found:
            if u.pair in self.later and team_top[u.team, u.map]:
                x, n, base_x, base_n = out[u.team]
                own = comp == ranked(team_top[u.team, u.map], 1)[0][0]
                league = comp == ranked(league_top[u.map], 1)[0][0]
                out[u.team] = (x + own, n + 1, base_x + league, base_n + 1)
        note = team_note(HabitTest.share_gain, share_gain(out).without_p(), self.games)
        return habit_note(HabitKey.comp, None, note)


class Games(Study[dict[str, set[int]]]):
    name = "games"
    hackathon_only = True

    def run(self, store: Store) -> dict[str, set[int]]:
        return games_by_team(units(store))
