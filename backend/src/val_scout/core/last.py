# "Last N maps" windows of one team, from plain rows (no database): the team's most recent N valid
# maps by series date then map order (a count of maps, never days). docs/decisions.md, section 13.
#
# A window is served for every team with more than N maps; a team with N or fewer has no such cut.

from typing import NamedTuple

LASTS = (5, 10, 20)
LAST = "last-"


def last_key(n: int) -> str:
    return f"{LAST}{n}"


def last_count(key: str) -> int | None:
    count = key.removeprefix(LAST)
    return int(count) if key.startswith(LAST) and count.isdigit() and int(count) in LASTS else None


class LastGame(NamedTuple):
    game: str
    season: str  # the season the map falls in


class LastRanges(NamedTuple):
    served: dict[str, frozenset[str]]  # window key -> games
    seasons: dict[str, str]  # window key -> the season its newest map is in: its league baseline


def plan_last(ordered: list[LastGame]) -> LastRanges:
    out = LastRanges({}, {})
    for n in sorted(LASTS):
        if len(ordered) > n:
            key = last_key(n)
            out.served[key] = frozenset(g.game for g in ordered[-n:])
            out.seasons[key] = ordered[-1].season
    return out
