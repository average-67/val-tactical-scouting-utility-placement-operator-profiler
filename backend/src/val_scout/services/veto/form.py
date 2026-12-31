import math
from bisect import bisect_left
from collections import defaultdict
from typing import TYPE_CHECKING, NamedTuple

from val_scout.dao.reads.games import series_games
from val_scout.dao.reads.rounds import veto_steps
from val_scout.dao.store import kept
from val_scout.schemas.enums import VetoAction
from val_scout.schemas.veto import MapForm, VetoForm
from val_scout.services.matchup.rating import map_results

if TYPE_CHECKING:
    from collections.abc import Collection, Iterable, Sequence
    from datetime import datetime

    from val_scout.core.numbers.rating import Result
    from val_scout.dao.store import Store
    from val_scout.services.veto.history import Steps

POOL = 7
NAMED = 3
TEAM_HALF, TEAM_PRIOR = 3, 2
MAPS_HALF, MAPS_PRIOR = 20, 8
LEAGUE_HALF, LEAGUE_PRIOR, LEAGUE_LAST = 40, 3, 200
EVEN = {VetoAction.ban: 1 / 6.5, VetoAction.pick: 1 / 4.5}


class Weights(NamedTuple):
    share: float
    last: float
    play: float
    margin: float
    their_play: float = 0.0
    their_margin: float = 0.0


WEIGHTS = {
    VetoAction.ban: Weights(0.35, 1.33, -0.77, -8.45, 1.14, 10.49),
    VetoAction.pick: Weights(0.43, 0.0, 0.32, 13.39, -0.5, -6.8),
    VetoAction.decider: Weights(0.03, 0.0, 0.3, 5.89, 0.3, 5.89),
}


class Vetoed(NamedTuple):
    sid: int
    at: datetime
    teams: tuple[str, str]
    steps: Steps


class Turn(NamedTuple):
    team: str | None
    action: VetoAction
    map: str
    open: tuple[str, ...]


def turns(steps: Steps) -> list[Turn]:
    out: list[Turn] = []
    left = [m for _, _, m in steps]
    banned: set[str | None] = set()
    for team, action, m in steps:
        if action == VetoAction.pick or (action == VetoAction.ban and team not in banned):
            out.append(Turn(team, VetoAction(action), m, tuple(left)))
        if action == VetoAction.ban:
            banned.add(team)
        left.remove(m)
    return out


type Shares = dict[VetoAction, dict[str, float]]


def _shares(series: Iterable[Iterable[Turn]], half: int, prior: int, base: Shares) -> Shares:
    taken: dict[tuple[VetoAction, str], float] = defaultdict(float)
    could: dict[tuple[VetoAction, str], float] = defaultdict(float)
    for age, found in enumerate(series):
        weight = 0.5 ** (age / half)
        for turn in found:
            taken[turn.action, turn.map] += weight
            for m in turn.open:
                could[turn.action, m] += weight
    return {
        action: {
            m: (taken[action, m] + prior * share) / (could[action, m] + prior)
            for m, share in of.items()
        }
        for action, of in base.items()
    }


class Book:
    def __init__(self, vetoed: Iterable[Vetoed], games: Iterable[Result]) -> None:
        self.vetoed = sorted(vetoed, key=lambda v: (v.at, v.sid))
        self.ats = [v.at for v in self.vetoed]
        self.turns = [turns(v.steps) for v in self.vetoed]
        self.games: dict[str, list[Result]] = defaultdict(list)
        for g in games:
            self.games[g.first].append(g)
            self.games[g.second].append(g)

    def _seen(self, at: datetime | None) -> int:
        return len(self.ats) if at is None else bisect_left(self.ats, at)

    def pool(self, at: datetime | None = None) -> list[str]:
        found: dict[str, None] = {}
        for v in reversed(self.vetoed[: self._seen(at)]):
            for _, _, m in v.steps:
                if len(found) < POOL:
                    found[m] = None
            if len(found) == POOL:
                break
        return sorted(found)

    def forms(self, teams: Sequence[str], at: datetime | None = None) -> list[VetoForm]:
        upto, pool = self._seen(at), self.pool(at)
        latest = reversed(self.turns[max(0, upto - LEAGUE_LAST) : upto])
        even = {action: dict.fromkeys(pool, share) for action, share in EVEN.items()}
        league = _shares(latest, LEAGUE_HALF, LEAGUE_PRIOR, even)
        return [self._form(team, at, upto, league) for team in teams]

    def _form(self, team: str, at: datetime | None, upto: int, league: Shares) -> VetoForm:
        mine = [i for i in reversed(range(upto)) if team in self.vetoed[i].teams]
        own = [[t for t in self.turns[i] if t.team == team] for i in mine]
        shares = _shares(own, TEAM_HALF, TEAM_PRIOR, league)
        last = {t.map for t in (own[0] if own else ()) if t.action == VetoAction.ban}
        played, margin = self._played(team, at)
        pool = league[VetoAction.ban]
        usual = sum(margin.values()) / (sum(played.values()) + MAPS_PRIOR)
        in_pool = sum(played[m] for m in pool)
        return VetoForm(
            series=len(mine),
            maps={
                m: MapForm(
                    first_ban=round(shares[VetoAction.ban][m], 4),
                    last_ban=m in last,
                    pick=round(shares[VetoAction.pick][m], 4),
                    play=round((played[m] + MAPS_PRIOR / POOL) / (in_pool + MAPS_PRIOR), 4),
                    margin=round(
                        (margin[m] + MAPS_PRIOR * usual) / (played[m] + MAPS_PRIOR) - usual, 4
                    ),
                )
                for m in pool
            },
        )

    def _played(self, team: str, at: datetime | None) -> tuple[dict[str, float], dict[str, float]]:
        played: dict[str, float] = defaultdict(float)
        margin: dict[str, float] = defaultdict(float)
        found = [g for g in self.games.get(team, ()) if at is None or g.started_at < at]
        for age, g in enumerate(reversed(found)):
            weight = 0.5 ** (age / MAPS_HALF)
            played[g.map] += weight
            margin[g.map] += weight * g.margin * (1 if g.first == team else -1)
        return played, margin


def ranked(
    action: VetoAction, mine: VetoForm, theirs: VetoForm, gone: Collection[str]
) -> list[str]:
    w = WEIGHTS[action]
    both = action == VetoAction.decider

    def score(m: str) -> float:
        a, b = mine.maps[m], theirs.maps[m]
        share = math.log(a.pick if action == VetoAction.pick else a.first_ban)
        if both:
            share += math.log(b.first_ban)
        return (
            w.share * share
            + w.last * a.last_ban
            + w.play * math.log(a.play)
            + w.margin * a.margin
            + w.their_play * math.log(b.play)
            + w.their_margin * b.margin
        )

    return sorted((m for m in mine.maps if m not in gone), key=lambda m: (-score(m), m))


@kept
def book(store: Store) -> Book:
    played = series_games(store)
    vetoed = [
        Vetoed(series, first.started_at, first.teams, steps)
        for series, steps in veto_steps(store).items()
        for first in played.get(series, ())[:1]
    ]
    return Book(vetoed, map_results(store))


def build(store: Store, team: str) -> VetoForm | None:
    found = book(store)
    return found.forms([team])[0] if found.pool() else None
