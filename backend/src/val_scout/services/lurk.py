from collections import Counter, defaultdict
from functools import cache
from typing import TYPE_CHECKING

from val_scout.core import callouts
from val_scout.core.evidence import Share
from val_scout.dao.build_reads import positions as position_reads
from val_scout.dao.run_cache import per_run
from val_scout.schemas.players import Lurk
from val_scout.services import rows

if TYPE_CHECKING:
    from sqlalchemy import Connection

type Slice = tuple[str, str, str]  # team, window, map ("" for all maps)


# player -> [attacker rounds with a sample, rounds lurked in], and where the lurks were
class Tally:
    def __init__(self) -> None:
        self.rounds: Counter[str] = Counter()
        self.lurked: Counter[str] = Counter()
        self.places: dict[str, Counter[tuple[str, str]]] = defaultdict(Counter)


@per_run
@cache
def tallies(conn: Connection) -> dict[Slice, Tally]:
    out: dict[Slice, Tally] = defaultdict(Tally)
    for team, window, m, player, lurked, at, n in position_reads.lurk_rounds(conn, rows.kept(conn)):
        place = None if at is None else callouts.near(m, at)
        for key in ((team, window, ""), (team, window, m)):
            t = out[key]
            t.rounds[player] += n
            if lurked:
                t.lurked[player] += n
                if place:
                    t.places[player][m, place] += n
    return out


def build(
    conn: Connection, team: str, window: str, player: str, map_name: str | None
) -> Lurk | None:
    t = tallies(conn).get((team, window, map_name or ""))
    if t is None or not t.rounds[player]:
        return None
    # the most rounds first, ties by map then place
    top = min(t.places[player].items(), key=lambda kv: (-kv[1], kv[0]), default=None)
    return Lurk(
        rounds=Share(count=t.lurked[player], total=t.rounds[player]),
        map=top[0][0] if top else None,
        callout=top[0][1] if top else None,
    )
