# What both teams' earlier series say about each map of the pool, and which map a step takes next.
# Settings and weights were chosen once, on the starter data's 90 vetoed series before
# `FORECAST_FROM` (never on Open Access rows); evaluate scores the later ones.

import math
from bisect import bisect_left
from collections import defaultdict
from functools import cache
from typing import TYPE_CHECKING, NamedTuple

from val_scout.dao.build_reads import vetoes as veto_reads
from val_scout.dao.run_cache import per_run
from val_scout.schemas.enums import VetoAction
from val_scout.schemas.veto import MapForm, VetoForm
from val_scout.services import rows
from val_scout.services.rating import map_results

if TYPE_CHECKING:
    from collections.abc import Collection, Iterable, Sequence
    from datetime import datetime

    from sqlalchemy import Connection

    from val_scout.services.veto.history import Steps

POOL = 7  # maps in rotation
NAMED = 3  # names per step, most likely first
# a series or map loses half its weight after this many newer ones; the prior is counted in the
# same unit: series of the league's share, maps of an even share and the team's usual margin
TEAM_HALF, TEAM_PRIOR = 3, 2
MAPS_HALF, MAPS_PRIOR = 20, 8
LEAGUE_HALF, LEAGUE_PRIOR, LEAGUE_LAST = 40, 3, 200
# an even share of the maps open at a first ban (between the two) and at a pick
EVEN = {VetoAction.ban: 1 / 6.5, VetoAction.pick: 1 / 4.5}


class Weights(NamedTuple):
    share: float  # log share of the open maps it bans first (picks, for a pick)
    last: float  # the first ban of its latest series
    play: float  # log of how much of its recent maps
    margin: float  # rounds won minus lost there, against its usual
    their_play: float = 0.0
    their_margin: float = 0.0


WEIGHTS = {
    VetoAction.ban: Weights(0.35, 1.33, -0.77, -8.45, 1.14, 10.49),
    VetoAction.pick: Weights(0.43, 0.0, 0.32, 13.39, -0.5, -6.8),
    VetoAction.decider: Weights(0.03, 0.0, 0.3, 5.89, 0.3, 5.89),
}


class Vetoed(NamedTuple):
    sid: str
    at: datetime
    teams: tuple[str, str]
    steps: Steps


class Turn(NamedTuple):
    team: str | None
    action: VetoAction
    map: str
    open: tuple[str, ...]


# first bans and picks only, with the maps still open at each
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


# how often each map was taken when it was open; newest series first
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
    def __init__(self, vetoed: Iterable[Vetoed], games: Iterable[dict]) -> None:
        self.vetoed = sorted(vetoed, key=lambda v: (v.at, v.sid))
        self.ats = [v.at for v in self.vetoed]
        self.turns = [turns(v.steps) for v in self.vetoed]
        self.games: dict[str, list[dict]] = defaultdict(list)
        for g in games:  # by start time
            self.games[g["first"]].append(g)
            self.games[g["second"]].append(g)

    # series that started before `at`: strictly earlier only
    def _seen(self, at: datetime | None) -> int:
        return len(self.ats) if at is None else bisect_left(self.ats, at)

    # the maps of the latest vetoed series; an unfinished veto is filled from the ones before it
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

    # weighted maps played, and the round margin summed over them
    def _played(self, team: str, at: datetime | None) -> tuple[dict[str, float], dict[str, float]]:
        played: dict[str, float] = defaultdict(float)
        margin: dict[str, float] = defaultdict(float)
        found = [g for g in self.games.get(team, ()) if at is None or g["started_at"] < at]
        for age, g in enumerate(reversed(found)):
            weight = 0.5 ** (age / MAPS_HALF)
            played[g["map"]] += weight
            margin[g["map"]] += weight * g["margin"] * (1 if g["first"] == team else -1)
        return played, margin


# the open maps, most likely first
def ranked(
    action: VetoAction, mine: VetoForm, theirs: VetoForm, gone: Collection[str]
) -> list[str]:
    w = WEIGHTS[action]
    both = action == VetoAction.decider  # left over: neither team's turn, so both shares count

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


@per_run
@cache
def book(conn: Connection) -> Book:
    steps: dict[str, Steps] = defaultdict(list)
    for sid, team, action, m in veto_reads.steps(conn):
        steps[sid].append((team, action, m))
    at: dict[str, datetime] = {}
    teams: dict[str, list[str]] = defaultdict(list)
    for sid, team, when, _ in veto_reads.series_teams(conn, sorted(steps)):
        at[sid] = when
        teams[sid].append(team)
    return Book(
        (
            Vetoed(sid, at[sid], (found[0], found[1]), steps[sid])
            for sid, found in teams.items()
            if len(found) == 2  # noqa: PLR2004 - a series is two teams
        ),
        map_results(conn),
    )


# team slug -> its form after its latest map; nothing without a recorded veto to know the pool from
def build(conn: Connection) -> dict[str, VetoForm]:
    found = book(conn)
    if not found.pool():
        return {}
    slugs = rows.team_ids(conn)
    return dict(zip(slugs, found.forms(list(slugs.values())), strict=True))
