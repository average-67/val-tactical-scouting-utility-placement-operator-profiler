from collections import Counter
from dataclasses import dataclass, replace
from typing import TYPE_CHECKING

from val_scout.dao.reads.games import handles, seats, window_games

if TYPE_CHECKING:
    from collections.abc import Callable, Hashable, Iterable, Mapping

    from val_scout.dao.reads.games import Game
    from val_scout.dao.store import Store

type Pair = tuple[int, str]
type Counted[K: Hashable] = Mapping[Pair, Mapping[K, int]]
type Read[K: Hashable] = Callable[[Store], Counted[K]]

LINEUP = 5


@dataclass(frozen=True, slots=True)
class Slice:
    team: str
    window: str
    map: str | None = None
    opponent: str | None = None

    def on(self, map_name: str | None) -> Slice:
        return replace(self, map=map_name)

    def keeps(self, game: Game, team: str) -> bool:
        return self.opponent in (None, game.opponent(team))


def games_in(store: Store, s: Slice) -> list[Game]:
    return [
        g for g in window_games(store, s.window, s.map) if s.team in g.teams and s.keeps(g, s.team)
    ]


def detail_games(store: Store, s: Slice) -> list[Game]:
    return [g for g in games_in(store, s) if g.detail]


def league_pairs(store: Store, s: Slice) -> list[Pair]:
    return [
        (g.game, team)
        for g in window_games(store, s.window, s.map)
        if s.team not in g.teams
        for team in g.teams
        if s.keeps(g, team)
    ]


def total[K: Hashable](counts: Counted[K], pairs: Iterable[Pair]) -> Counter[K]:
    out: Counter[K] = Counter()
    for pair in pairs:
        for key, n in counts.get(pair, {}).items():
            out[key] += n
    return out


def own[K: Hashable](store: Store, read: Read[K], s: Slice) -> Counter[K]:
    return total(read(store), ((g.game, s.team) for g in games_in(store, s)))


def league[K: Hashable](store: Store, read: Read[K], s: Slice) -> Counter[K]:
    if s.opponent:
        return total(read(store), league_pairs(store, s))
    everyone = store.keep_recent(
        (read, s.window, s.map),
        lambda: total(
            read(store),
            ((g.game, team) for g in window_games(store, s.window, s.map) for team in g.teams),
        ),
    )
    return everyone - total(
        read(store), ((g.game, team) for g in games_in(store, s) for team in g.teams)
    )


def lineup(store: Store, s: Slice) -> dict[int, str]:
    names, last, played = handles(store), {}, Counter[int]()
    for g in games_in(store, Slice(s.team, s.window)):
        for seat in seats(store).get((g.game, s.team), ()):
            last[seat.player] = g.started_at
            played[seat.player] += 1
    newest = sorted(last, key=lambda p: (-last[p].timestamp(), -played[p], p))
    return {player: names[player] for player in newest[:LINEUP]}
