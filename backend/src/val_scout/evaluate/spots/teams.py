from collections import defaultdict
from typing import TYPE_CHECKING

from val_scout.core.rules import HABIT_GAMES, HABIT_SHARE, SETUP_T, STANDARD_SHARE
from val_scout.core.windows import ALL
from val_scout.dao.reads.evaluation import units
from val_scout.evaluate.base.study import MapStudy, Study
from val_scout.services.spots.cluster import candidates, league_hits_by_spot, side_index, spot_hits
from val_scout.services.spots.find import SIDES, Place, place
from val_scout.services.spots.shares import NONE, Rounds, played_index, shares, shares_of

if TYPE_CHECKING:
    from collections.abc import Iterable
    from datetime import datetime

    from val_scout.core.numbers.evidence import Share
    from val_scout.dao.store import Store
    from val_scout.services.spots.cluster import AbilityPoint

type Pair = tuple[int, str]
type Split = tuple[set[Pair], set[Pair]]
type Counts = dict[str, list[float]]

KINDS = ("own", "seen", "standard")


def _side(p: Place, side: str) -> Place:
    return Place(
        [c for c in p.casts if c.side == side and c.t < SETUP_T],
        [b for b in p.base if b.side == side],
    )


def _played(p: Place, team: str, games: set[Pair]) -> Place:
    return Place(
        [c for c in p.casts if c.team == team and (c.game, team) in games],
        [b for b in p.base if b.team == team and (b.game, team) in games],
    )


def _shares(agents: list[str], spots: list[AbilityPoint], p: Place) -> list[Share]:
    return [s.games for s in shares(agents, spot_hits(p.casts, spots), p.base)]


def _others(played: Rounds, team: str) -> Rounds:
    return Rounds({pair: mask for pair, mask in played.masks.items() if pair[1] != team})


def _kind(share: Share) -> str | None:
    if not share.total:
        return None
    if share.count / share.total < STANDARD_SHARE:
        return "standard"
    if share.count < HABIT_GAMES:
        return None
    return "own" if share.count / share.total >= HABIT_SHARE else "seen"


def seen_again(p: Place, split: Split) -> dict[str, Counts]:
    out: dict[str, Counts] = {kind: defaultdict(lambda: [0, 0, 0, 0]) for kind in KINDS}
    earlier, later = split
    for side in SIDES:
        here = _side(p, side)
        past = Place(
            [c for c in here.casts if (c.game, c.team) in earlier],
            [b for b in here.base if (b.game, b.team) in earlier],
        )
        index, played = side_index(past.casts, side), played_index(past.base, side)
        for team in sorted({team for _, team in later}):
            before, after = _played(past, team, earlier), _played(here, team, later)
            found = candidates(before.casts)
            seen = _shares([f.agent for f in found], [f.at for f in found], before)
            chosen = [
                (spot, kind)
                for spot, share in zip(found, seen, strict=True)
                if (kind := _kind(share))
            ]
            agents, spots = [f.agent for f, _ in chosen], [f.at for f, _ in chosen]
            then = _shares(agents, spots, after)
            hits = league_hits_by_spot(index, team, spots)
            rest = [_others(played.get(agent, NONE), team) for agent in agents]
            others = [s.games for s in shares_of(hits, rest)]
            for (_, kind), mine, theirs in zip(chosen, then, others, strict=True):
                if mine.total and theirs.total:
                    expected = theirs.count * mine.total / theirs.total
                    new = (mine.count, mine.total, expected, mine.total)
                    out[kind][team] = [a + b for a, b in zip(out[kind][team], new, strict=True)]
    return {kind: dict(found) for kind, found in out.items()}


def by_event(store: Store) -> list[Split]:
    events: dict[str, set[Pair]] = defaultdict(set)
    starts: dict[str, datetime] = {}
    at: dict[Pair, datetime] = {}
    for u in units(store):
        events[u.event].add(u.pair)
        starts.setdefault(u.event, u.at)
        at[u.pair] = u.at
    return [
        ({pair for pair, when in at.items() if when < starts[event]}, events[event])
        for event in sorted(events, key=lambda e: (starts[e], e))
    ]


def total(found: Iterable[dict[str, Counts]]) -> dict[str, Counts]:
    out: dict[str, Counts] = {kind: defaultdict(lambda: [0, 0, 0, 0]) for kind in KINDS}
    for one in found:
        for kind, teams in one.items():
            for team, counts in teams.items():
                out[kind][team] = [a + b for a, b in zip(out[kind][team], counts, strict=True)]
    return out


class Games(Study[dict[str, set[int]]]):
    name = "games"
    hackathon_only = True

    def run(self, store: Store) -> dict[str, set[int]]:
        out: dict[str, set[int]] = defaultdict(set)
        for u in units(store):
            out[u.team].add(u.game)
        return dict(out)


class TeamSpots(MapStudy[dict[str, Counts]]):
    name = "spots_team"

    def run(self, store: Store, map_name: str) -> dict[str, Counts]:
        p = place(store, ALL, map_name)
        found = total(seen_again(p, split) for split in by_event(store) if split[0])
        return {kind: dict(teams) for kind, teams in found.items()}
