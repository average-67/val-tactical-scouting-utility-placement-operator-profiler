import re
from collections import Counter, defaultdict
from typing import TYPE_CHECKING

from val_scout.core.game import INTERNATIONAL
from val_scout.export import kept_rows
from val_scout.schemas.enums import WindowKind

if TYPE_CHECKING:
    from sqlalchemy import Connection


def tag(name: str) -> str:
    words = [w for w in name.replace("(", " ").split() if w[0].isalnum()]
    return ("".join(w[0] for w in words[:3]) if len(words) > 1 else name[:3]).upper()


NUMBERED = re.compile(r"\s*\(\d+\)$")


def league(event: str) -> str:
    return event.split(" - ", maxsplit=1)[0]


CUPS = frozenset({*INTERNATIONAL, "Game Changers Championship"})
QUALIFIER = re.compile(r"Qualifier|LCQ|Clash|Ascension")


# A team's league is its latest home league; cups and qualifiers count only when it has none.
def home_league(events: list[str]) -> str:
    home = (e for e in events if league(e) not in CUPS and not QUALIFIER.search(e))
    return league(next(home, events[0]))


def _latest_first[T: tuple](found: list[T], at: int, key: int) -> list[T]:
    # newest first, a row without a time last; ties by `key`
    by_key = sorted(found, key=lambda r: r[key])
    timed = sorted((r for r in by_key if r[at] is not None), key=lambda r: r[at], reverse=True)
    return [*timed, *(r for r in by_key if r[at] is None)]


def teams(conn: Connection) -> list[tuple]:
    played = defaultdict(list)
    for g in _latest_first(kept_rows.team_games(conn), at=4, key=1):
        played[g.team].append(g)
    series = defaultdict(list)
    for team, *rest in _latest_first(kept_rows.team_series(conn), at=1, key=2):
        series[team].append(rest)
    by_season: dict[str, Counter[int]] = defaultdict(Counter)
    for k in kept_rows.windows(conn):
        if k.kind == WindowKind.season:
            by_season[k.team][int(k.window)] += 1
    out = []
    for team, found in sorted(played.items()):
        mine = series[team]
        n, won = len(mine), sum(1 for _, _, w, _ in mine if w)
        shown = NUMBERED.sub("", found[0].name)
        where = home_league([e for *_, e in mine])
        season, maps = max(by_season[team].items(), default=(None, 0))
        out.append((team, shown, tag(shown), where, len(found), n, won, season, maps))
    return out
