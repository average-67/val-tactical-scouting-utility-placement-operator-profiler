from collections import defaultdict
from typing import TYPE_CHECKING

from val_scout.core.rules import PLAYER_SETUP_T, SPOT_PLACEABLE_TEST, SPOT_PLAYER_TEST
from val_scout.core.windows import ALL
from val_scout.evaluate.base.bootstrap import share_gain
from val_scout.evaluate.base.study import MapStudy
from val_scout.evaluate.players.player_holdout import Tested, played, starts
from val_scout.schemas.enums import Side
from val_scout.services.spots.cluster import (
    UTILITY_RADIUS,
    casts_by_team,
    league_hits_by_spot,
    side_index,
)
from val_scout.services.spots.find import SIDES, League, Place, place, side_spots
from val_scout.services.spots.shares import games_of, shares_of

if TYPE_CHECKING:
    from collections.abc import Collection, Iterable, Iterator, Mapping
    from datetime import datetime

    from val_scout.dao.store import Store
    from val_scout.schemas.checks.evaluation import RepeatNote
    from val_scout.services.spots.cluster import Cast
    from val_scout.services.spots.find import Found

type Counts = dict[str, dict[int, list[int]]]
type Maps = dict[str, set[int]]


class Before:
    def __init__(self, whole: Place, at: Mapping[int, datetime], cut: datetime) -> None:
        casts = [c for c in whole.casts if at.get(c.game, cut) < cut]
        self.base = [b for b in whole.base if at.get(b.game, cut) < cut]
        self.casts = casts_by_team(casts)
        self.league = League.of(casts, self.base)
        fast = [c for c in casts if c.t < PLAYER_SETUP_T]
        self.fast = {side: side_index(fast, side) for side in SIDES}

    def owned(self, team: str) -> Iterator[tuple[Found, list[int]]]:
        mine, games = self.casts.get(team, []), games_of(self.base, team)
        for side in SIDES:
            for found in side_spots(mine, team, games, side, self.league):
                if found.owner is not None:
                    league = self.league.played[side][found.agent].league(games)
                    hits = league_hits_by_spot(self.fast[side], team, [found.at])
                    share = shares_of(hits, [league])[0].games
                    yield found, [share.count, share.total]


def _again(casts: Iterable[Cast], spot: Found, games: Collection[int]) -> set[int]:
    return {
        c.game
        for c in casts
        if c.game in games
        and (c.player, c.side, c.ability) == (spot.owner, spot.side, spot.ability)
        and c.t < PLAYER_SETUP_T
        and (c.x - spot.x) ** 2 + (c.y - spot.y) ** 2 < UTILITY_RADIUS**2
    }


class PlayerSpots(MapStudy[tuple[Counts, Maps]]):
    name = "spots_player"

    def run(self, store: Store, map_name: str) -> tuple[Counts, Maps]:
        everyone = played(store)
        at = {p.game: p.at for p in everyone}
        series = {p.game: p.series for p in everyone}
        agent_of = {(p.game, p.team, p.player): p.agent for p in everyone}
        games: dict[str, dict[str, set[int]]] = defaultdict(lambda: defaultdict(set))
        for p in everyone:
            if p.map == map_name:
                games[p.event][p.team].add(p.game)
        whole = place(store, ALL, map_name)
        placed_by_team = casts_by_team(whole.casts)
        out: Counts = defaultdict(lambda: defaultdict(lambda: [0, 0, 0, 0]))
        seen: Maps = defaultdict(set)
        first = starts(everyone)
        for event in sorted(games, key=lambda e: (first[e], e)):
            before = Before(whole, at, first[event])
            for team, later in sorted(games[event].items()):
                for spot, league in before.owned(team):
                    observed = {
                        g for g in later if agent_of.get((g, team, spot.owner)) == spot.agent
                    }
                    again = _again(placed_by_team.get(team, ()), spot, observed)
                    placeable = spot.cls == "placeable" and spot.side == Side.defender
                    test = SPOT_PLACEABLE_TEST if placeable else SPOT_PLAYER_TEST
                    for g in observed:
                        row, new = out[test][series[g]], (g in again, 1, *league)
                        out[test][series[g]] = [a + b for a, b in zip(row, new, strict=True)]
                    if observed:
                        seen[test] |= observed
        return {t: dict(v) for t, v in out.items()}, dict(seen)


def notes(by_map: Iterable[tuple[Counts, Maps]]) -> dict[str, RepeatNote]:
    counts: Counts = defaultdict(lambda: defaultdict(lambda: [0, 0, 0, 0]))
    maps: Maps = defaultdict(set)
    for found, seen in by_map:
        for test, by_series in found.items():
            for series, row in by_series.items():
                total = counts[test][series]
                counts[test][series] = [a + b for a, b in zip(total, row, strict=True)]
        for test, games in seen.items():
            maps[test] |= games
    return {
        test: Tested(share_gain(counts[test]), len(maps[test])).note()
        for test in (SPOT_PLAYER_TEST, SPOT_PLACEABLE_TEST)
    }
