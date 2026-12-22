from bisect import bisect_left
from collections import Counter, defaultdict
from typing import TYPE_CHECKING, NamedTuple

from val_scout.evaluate.bootstrap import Found, share_gain
from val_scout.evaluate.notes import repeat_note
from val_scout.schemas.enums import HabitTest
from val_scout.services.players import LAST_MAPS, rank_on_map

if TYPE_CHECKING:
    from collections.abc import Iterable, Sequence
    from datetime import datetime

    from val_scout.schemas.evaluation import RepeatNote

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

    def note(self) -> RepeatNote:
        return repeat_note(HabitTest.share_gain, self.found.without_p(), teams=0, maps=self.games)


def starts(played: Sequence[Played]) -> dict[str, datetime]:
    out: dict[str, datetime] = {}
    for p in played:
        out[p.event] = min(out.get(p.event, p.at), p.at)
    return out


# x, n: player-maps on a map the player played before with the team, where the page ranks agents
def pool_test(played: Sequence[Played]) -> Tested:
    by_player: dict[tuple[str, str], list[Played]] = defaultdict(list)
    for p in sorted(played, key=lambda q: (q.at, q.game)):
        by_player[p.team, p.player].append(p)
    first = starts(played)
    out: dict[str, list[int]] = defaultdict(lambda: [0, 0, 0, 0])
    games: set[str] = set()
    for mine in by_player.values():
        times = [p.at for p in mine]
        for p in mine:
            cut = first[p.event]
            earlier = mine[: bisect_left(times, cut)]
            on_map = Counter(q.agent for q in earlier if q.map == p.map)
            if len(earlier) < MIN_MAPS or not on_map:
                continue
            last = earlier[-LAST_MAPS:]
            last_on = Counter(q.agent for q in last if q.map == p.map)
            top = rank_on_map(on_map, last_on, Counter(q.agent for q in last))[0][0]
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
