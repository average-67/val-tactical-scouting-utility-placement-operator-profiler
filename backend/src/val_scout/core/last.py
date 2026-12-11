# "Last N maps" windows of one team, from plain rows (no database): the team's most recent N valid
# maps by series date then map order (a count of maps, never days). docs/decisions.md, section 13.
#
# A window is served when it is a real cut (the team has more than N maps), keeps 2+ maps under the
# unit rule, and differs by 0 or 2+ kept maps from every window it nests with (all, a season, an
# event, a patch range, another last window): the same pairs the writer and the leak scan read.

from collections import Counter
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.floor import MIN_GAMES

if TYPE_CHECKING:
    from collections.abc import Collection, Iterable

LASTS = (5, 10, 20)
LAST = "last-"


def last_key(n: int) -> str:
    return f"{LAST}{n}"


def last_count(key: str) -> int | None:
    count = key.removeprefix(LAST)
    return int(count) if key.startswith(LAST) and count.isdigit() and int(count) in LASTS else None


class LastGame(NamedTuple):
    game: str
    unit: tuple[str, str, str]  # map, event, season


class LastRanges(NamedTuple):
    served: dict[str, frozenset[str]]  # window key -> games
    unavailable: dict[str, int]  # window key -> N: a cut the floor or the remainder rule drops
    seasons: dict[str, str]  # window key -> the season its newest map is in: its league baseline


def kept_maps(info: dict[str, LastGame], games: Iterable[str]) -> int:
    found = list(games)
    units = Counter(info[g].unit for g in found)
    return sum(1 for g in found if units[info[g].unit] >= MIN_GAMES)


def plan_last(
    ordered: list[LastGame], fixed: Collection[frozenset[str]] = (), counts: Iterable[int] = LASTS
) -> LastRanges:
    info = {g.game: g for g in ordered}
    all_games = frozenset(info)
    # a game of a unit with one map in all is never published, so it is no part of a pair
    units = Counter(g.unit for g in ordered)
    in_all = {g.game for g in ordered if units[g.unit] >= MIN_GAMES}
    others = [*fixed, all_games]
    out = LastRanges({}, {}, {})
    for n in sorted(counts):
        if len(ordered) <= n:
            continue
        key = last_key(n)
        got = frozenset(g.game for g in ordered[-n:])
        mine = kept_maps(info, got)
        if mine < MIN_GAMES or not _pairs_ok(info, in_all, got, mine, others):
            out.unavailable[key] = n
            continue
        others.append(got)
        out.served[key] = got
        out.seasons[key] = ordered[-1].unit[2]
    return out


def _pairs_ok(
    info: dict[str, LastGame],
    in_all: set[str],
    got: frozenset[str],
    mine: int,
    others: Collection[frozenset[str]],
) -> bool:
    for other in others:
        inner, outer = got & in_all, other & in_all
        if inner < outer:
            gap = kept_maps(info, other) - mine
        elif outer < inner:
            gap = mine - kept_maps(info, other)
        else:
            continue
        if gap == 1:
            return False
    return True
