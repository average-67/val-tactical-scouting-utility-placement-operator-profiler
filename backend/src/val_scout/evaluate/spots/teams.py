from collections import defaultdict
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.rules import HABIT_GAMES, HABIT_SHARE, SETUP_T, STANDARD_SHARE
from val_scout.core.windows import ALL
from val_scout.dao.reads.evaluation import units
from val_scout.evaluate.base.study import MapStudy
from val_scout.evaluate.habits.halves import games_by_team, later_games
from val_scout.services.matches.ledger import by_newest_event
from val_scout.services.spots.cluster import candidates, league_hits_by_spot, side_index, spot_hits
from val_scout.services.spots.find import SIDES, Place, place
from val_scout.services.spots.shares import NONE, Rounds, played_index, shares, shares_of

if TYPE_CHECKING:
    from collections.abc import Iterable

    from val_scout.core.numbers.evidence import Share
    from val_scout.dao.store import Store
    from val_scout.evaluate.habits.halves import Pair
    from val_scout.services.spots.cluster import AbilityPoint

type Split = tuple[set[Pair], set[Pair]]
type Counts = dict[str, list[int]]


class Found(NamedTuple):
    halves: tuple[Counts, Counts]
    newest_event: tuple[Counts, Counts]


def by_halves(store: Store) -> Split:
    later = later_games(units(store))
    return {u.pair for u in units(store)} - later, later


def by_event(store: Store) -> Split:
    earlier: set[Pair] = set()
    later: set[Pair] = set()
    for team, games in games_by_team(units(store)).items():
        older, newer = by_newest_event(store, games)
        earlier |= {(g, team) for g in older}
        later |= {(g, team) for g in newer}
    return earlier, later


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


def seen_again(p: Place, split: Split) -> tuple[Counts, Counts]:
    own: Counts = defaultdict(lambda: [0, 0, 0, 0])
    standard: Counts = defaultdict(lambda: [0, 0, 0, 0])
    earlier, later = split
    for side in SIDES:
        here = _side(p, side)
        index, played = side_index(here.casts, side), played_index(here.base, side)
        for team in sorted({c.team for c in here.casts}):
            before, after = _played(here, team, earlier), _played(here, team, later)
            found = candidates(before.casts)
            seen = _shares([f.agent for f in found], [f.at for f in found], before)
            chosen = []
            for spot, share in zip(found, seen, strict=True):
                x, n = share.count, share.total
                if n and x >= HABIT_GAMES and x / n >= HABIT_SHARE:
                    chosen.append((spot, own))
                elif n and x / n < STANDARD_SHARE:
                    chosen.append((spot, standard))
            agents, spots = [f.agent for f, _ in chosen], [f.at for f, _ in chosen]
            then = _shares(agents, spots, after)
            hits = league_hits_by_spot(index, team, spots)
            rest = [_others(played.get(agent, NONE), team) for agent in agents]
            others = [s.games for s in shares_of(hits, rest)]
            for (_, into), mine, theirs in zip(chosen, then, others, strict=True):
                if mine.total:
                    new = (mine.count, mine.total, theirs.count, theirs.total)
                    into[team] = [a + b for a, b in zip(into[team], new, strict=True)]
    return dict(own), dict(standard)


class TeamSpots(MapStudy[Found]):
    name = "spots_team"

    def run(self, store: Store, map_name: str) -> Found:
        p = place(store, ALL, map_name)
        return Found(seen_again(p, by_halves(store)), seen_again(p, by_event(store)))


def total(by_map: Iterable[tuple[Counts, Counts]]) -> tuple[Counts, Counts]:
    own: Counts = defaultdict(lambda: [0, 0, 0, 0])
    standard: Counts = defaultdict(lambda: [0, 0, 0, 0])
    for found in by_map:
        for into, part in zip((own, standard), found, strict=True):
            for team, counts in part.items():
                into[team] = [a + b for a, b in zip(into[team], counts, strict=True)]
    return own, standard
