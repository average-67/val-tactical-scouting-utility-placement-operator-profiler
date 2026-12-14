# A held-out test on players, rolling by event: every event is forecast from the games that started
# before its first game. A player's next agent (the last 20 maps ranked on the map, against the
# most played agent over all earlier maps). Hits are counted per series, and the bootstrap
# resamples whole series.

from bisect import bisect_left
from collections import Counter, defaultdict
from typing import TYPE_CHECKING, NamedTuple

from val_scout.evaluate.bootstrap import Found, share_gain

if TYPE_CHECKING:
    from collections.abc import Iterable, Sequence
    from datetime import datetime

LAST_MAPS = 20  # the pool test's window: a player's last maps, as the players answer
MIN_MAPS = 3  # earlier maps a player needs before a map of his is forecast


class Played(NamedTuple):
    game: str
    team: str
    series: str
    event: str
    map: str
    at: datetime
    player: str
    agent: str


class Tested(NamedTuple):
    found: Found
    games: int  # distinct maps in the test


def _starts(played: Sequence[Played]) -> dict[str, datetime]:
    out: dict[str, datetime] = {}
    for p in played:
        out[p.event] = min(out.get(p.event, p.at), p.at)
    return out


# Each player-map with 3+ earlier maps: the agent ranked first by his last 20 maps, those on this
# map before the rest, against the agent he played most over every earlier map. x, n: player-maps.
def pool_test(played: Sequence[Played]) -> Tested:
    by_player: dict[str, list[Played]] = defaultdict(list)
    for p in sorted(played, key=lambda p: (p.at, p.game)):
        by_player[p.player].append(p)
    starts = _starts(played)
    out: dict[str, list[int]] = defaultdict(lambda: [0, 0, 0, 0])
    games: set[str] = set()
    for mine in by_player.values():
        times = [p.at for p in mine]
        for p in mine:
            cut = starts[p.event]
            earlier = mine[: bisect_left(times, cut)]
            if len(earlier) < MIN_MAPS:
                continue
            last = earlier[-LAST_MAPS:]
            anywhere = Counter(q.agent for q in last)
            on_map = Counter(q.agent for q in last if q.map == p.map)
            score = {a: 10 * on_map[a] + n for a, n in anywhere.items()} if on_map else anywhere
            top = min(score, key=lambda a: (-score[a], a))
            most = Counter(q.agent for q in earlier)
            base = min(most, key=lambda a: (-most[a], a))
            row = out[p.series]
            row[0] += top == p.agent
            row[1] += 1
            row[2] += base == p.agent
            row[3] += 1
            games.add(p.game)
    return Tested(share_gain(out), len(games))


def from_rows(found: Iterable[tuple]) -> list[Played]:
    return [Played(*r) for r in found]
