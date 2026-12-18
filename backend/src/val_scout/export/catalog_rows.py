import re
from collections import defaultdict
from typing import TYPE_CHECKING

from val_scout.export import kept_rows

if TYPE_CHECKING:
    from sqlalchemy import Connection


def tag(name: str) -> str:
    words = [w for w in name.replace("(", " ").split() if w[0].isalnum()]
    return ("".join(w[0] for w in words[:3]) if len(words) > 1 else name[:3]).upper()


NUMBERED = re.compile(r"\s*\(\d+\)$")


def league(event: str) -> str:
    return event.split(" - ", maxsplit=1)[0]


def _latest_first[T: tuple](found: list[T], at: int, key: int) -> list[T]:
    # newest first, a row without a time last; ties by `key`
    by_key = sorted(found, key=lambda r: r[key])
    timed = sorted((r for r in by_key if r[at] is not None), key=lambda r: r[at], reverse=True)
    return [*timed, *(r for r in by_key if r[at] is None)]


# Use the team's latest game name and latest series league.
def teams(conn: Connection) -> list[tuple]:
    played = defaultdict(list)
    for g in _latest_first(kept_rows.team_games(conn), at=4, key=1):
        played[g.team].append(g)
    series = defaultdict(list)
    for team, *rest in _latest_first(kept_rows.team_series(conn), at=1, key=2):
        series[team].append(rest)
    out = []
    for team, found in sorted(played.items()):
        mine = series[team]
        n, won = len(mine), sum(1 for _, _, w, _ in mine if w)
        shown = NUMBERED.sub("", found[0].name)
        out.append((team, shown, tag(shown), league(mine[0][3]), len(found), n, won))
    return out
