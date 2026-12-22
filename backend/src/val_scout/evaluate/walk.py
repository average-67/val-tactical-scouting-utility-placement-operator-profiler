from collections import defaultdict
from typing import TYPE_CHECKING, Protocol

from val_scout.dao.build_reads import evaluation as evaluation_reads

if TYPE_CHECKING:
    from collections.abc import Iterable, Iterator, Sequence
    from datetime import datetime

    from sqlalchemy import Connection, Subquery


class Dated(Protocol):
    @property
    def event(self) -> str | None: ...
    @property
    def at(self) -> datetime: ...


# `played` in start order; per event, the rows from before its first game that no earlier event
# was given, then the event's own rows: events overlap, so a row can be history late or never
def by_event[R: Dated](played: Sequence[R]) -> Iterator[tuple[Sequence[R], list[R]]]:
    events: dict[str | None, list[R]] = defaultdict(list)
    for r in played:
        events[r.event].append(r)
    seen = 0
    for _, here in sorted(events.items(), key=lambda e: (e[1][0].at, str(e[0]))):
        start = seen
        while seen < len(played) and played[seen].at < here[0].at:
            seen += 1
        yield played[start:seen], here


# (game, team) -> series, event, start
def games_info(conn: Connection, u: Subquery) -> dict[tuple[str, str], tuple[str, str, datetime]]:
    return {
        (game, team): (series, event, at)
        for game, team, series, event, at in evaluation_reads.team_games(conn, u)
    }


# habit rows (team, game, map, side, x, n) -> (game, team) -> x, n
def game_counts(found: Iterable[tuple]) -> dict[tuple[str, str], tuple[int, int]]:
    out: dict[tuple[str, str], tuple[int, int]] = defaultdict(lambda: (0, 0))
    for team, game, _, _, x, n in found:
        had_x, had_n = out[game, team]
        out[game, team] = (had_x + x, had_n + n)
    return out
