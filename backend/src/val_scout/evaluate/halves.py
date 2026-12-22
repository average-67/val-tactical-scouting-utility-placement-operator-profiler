# Each team's games in date order: the earlier half forecasts the later one.

from collections import Counter, defaultdict
from typing import TYPE_CHECKING

from val_scout.core.order import ranked
from val_scout.core.rules import shrink_of
from val_scout.dao.build_reads import evaluation as evaluation_reads
from val_scout.evaluate.bootstrap import Found, brier, resampled, skill, spearman
from val_scout.evaluate.notes import habit_note, team_note
from val_scout.schemas.enums import HabitKey, HabitTest, Side

if TYPE_CHECKING:
    from collections.abc import Hashable, Iterable, Mapping
    from datetime import datetime

    from sqlalchemy import Connection, Subquery

    from val_scout.schemas.evaluation import HabitNote

LEAST = 60  # units of the habit in each half: a team with fewer is left out of a correlation

type Half = tuple[int, int]
type Shares = tuple[int, int, int, int]


def later_games(found: Iterable[tuple[str, str, datetime]]) -> set[tuple[str, str]]:
    by_team: dict[str, list[tuple[datetime, str]]] = defaultdict(list)
    for team, game, at in found:
        by_team[team].append((at, game))
    out = set()
    for team, games in by_team.items():
        games.sort()
        out.update((team, game) for _, game in games[len(games) // 2 :])
    return out


# `prior` is the habit's k as served
def correlation[K: str](
    halves: Mapping[K, tuple[Half, Half]], least: int = LEAST, prior: int = 0
) -> Found:
    league_x = sum(a[0] for a, _ in halves.values())
    league_n = sum(a[1] for a, _ in halves.values())
    rate = league_x / league_n if league_n else 0.0
    pairs = {
        team: ((xa + prior * rate) / (na + prior), xb / nb)
        for team, ((xa, na), (xb, nb)) in halves.items()
        if na >= least and nb >= least
    }
    return resampled(pairs, spearman)


def brier_skill[K: str, C: Hashable](
    cells: Mapping[K, Mapping[C, tuple[Half, Half]]], prior: int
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
    def __init__(
        self,
        per_game: Mapping[str, list[tuple]],
        later: set[tuple[str, str]],
        games: Mapping[str, set[str]],
    ) -> None:
        self.per_game, self.later, self.games = per_game, later, games

    def correlated(self, key: HabitKey, side: Side | None = None) -> HabitNote:
        out: dict[str, list[list[int]]] = defaultdict(lambda: [[0, 0], [0, 0]])
        for team, game, _, played_side, x, n in self.per_game[key]:
            if side is None or played_side == side:
                half = out[team][(team, game) in self.later]
                half[0] += x
                half[1] += n
        halves = {t: ((a[0], a[1]), (b[0], b[1])) for t, (a, b) in out.items()}
        found = correlation(halves, prior=shrink_of(key, side))
        return habit_note(
            key, side, team_note(HabitTest.correlation, found.without_p(), self.games)
        )

    # the team's rate on each map and side against the league's on it
    def skilled(self, key: HabitKey) -> HabitNote:
        out: dict[str, dict[tuple[str, str], list[list[int]]]] = defaultdict(
            lambda: defaultdict(lambda: [[0, 0], [0, 0]])
        )
        for team, game, m, side, x, n in self.per_game[key]:
            half = out[team][m, side][(team, game) in self.later]
            half[0] += x
            half[1] += n
        cells = {
            t: {c: ((a[0], a[1]), (b[0], b[1])) for c, (a, b) in found.items()}
            for t, found in out.items()
        }
        found = brier_skill(cells, shrink_of(key))
        return habit_note(
            key, None, team_note(HabitTest.brier_skill, found.without_p(), self.games)
        )


# The later map uses the team's most played earlier comp on that map; the baseline is the league's.
def comps(conn: Connection, u: Subquery, later: set[tuple[str, str]]) -> dict[str, Shares]:
    found = evaluation_reads.unit_comps(conn, u)
    team_top: dict[tuple[str, str], Counter[str]] = defaultdict(Counter)
    league_top: dict[str, Counter[str]] = defaultdict(Counter)
    for team, game, m, comp in found:
        if (team, game) not in later:
            team_top[team, m][comp] += 1
            league_top[m][comp] += 1
    out: dict[str, Shares] = defaultdict(lambda: (0, 0, 0, 0))
    for team, game, m, comp in found:
        if (team, game) in later and team_top[team, m]:
            x, n, base_x, base_n = out[team]
            own = comp == ranked(team_top[team, m], 1)[0][0]
            league = comp == ranked(league_top[m], 1)[0][0]
            out[team] = (x + own, n + 1, base_x + league, base_n + 1)
    return out
