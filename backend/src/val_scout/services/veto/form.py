from bisect import bisect_left
from collections import Counter, defaultdict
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
RECENT_SERIES = 10
RECENT_MAPS = 30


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
        latest = self.turns[max(0, upto - RECENT_SERIES) : upto]
        league = Counter((t.action, t.map) for found in latest for t in found)
        return [self._form(team, at, upto, pool, league) for team in teams]

    def _form(
        self,
        team: str,
        at: datetime | None,
        upto: int,
        pool: list[str],
        league: Counter[tuple[VetoAction, str]],
    ) -> VetoForm:
        mine = [i for i in reversed(range(upto)) if team in self.vetoed[i].teams]
        own: dict[tuple[VetoAction, str], float] = defaultdict(float)
        for age, i in enumerate(mine[:RECENT_SERIES]):
            for turn in self.turns[i]:
                if turn.team == team:
                    own[turn.action, turn.map] += 1 / (age + 1)
        found = [g for g in self.games.get(team, ()) if at is None or g.started_at < at]
        played = Counter(g.map for g in found[-RECENT_MAPS:])
        return VetoForm(
            series=len(mine),
            maps={
                m: MapForm(
                    first_ban=round(own[VetoAction.ban, m], 6),
                    pick=round(own[VetoAction.pick, m], 6),
                    league_first_ban=league[VetoAction.ban, m],
                    league_pick=league[VetoAction.pick, m],
                    played=played[m],
                )
                for m in pool
            },
        )


def ranked(
    action: VetoAction, mine: VetoForm, theirs: VetoForm, gone: Collection[str]
) -> list[str]:
    def score(m: str) -> tuple[float, int]:
        a, b = mine.maps[m], theirs.maps[m]
        if action == VetoAction.ban:
            return a.first_ban, a.league_first_ban
        if action == VetoAction.pick:
            return a.pick, a.league_pick
        return a.played * b.played, a.played + b.played

    left = (m for m in mine.maps if m not in gone)
    return sorted(left, key=lambda m: (*(-v for v in score(m)), m))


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
