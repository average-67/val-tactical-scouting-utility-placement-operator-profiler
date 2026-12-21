# Patch-range windows of one team, from plain rows (no database): which ranges are served, which are
# only listed with their maps. Every from-to stretch of the team's own patches is also served.
# docs/decisions.md, section 11.
#
# The team's patches are cut into blocks in which every unit (map x event x season) and every
# player in a unit has 0 or `MIN_RANGE_MAPS`+ maps. A range starts at the first patch of a block
# and ends at the last patch of a block. The blocks only bound how many ranges are served (the
# export's size); no answer is hidden by them.

from collections import Counter
from dataclasses import dataclass, field
from typing import TYPE_CHECKING, NamedTuple

from val_scout.core.windows import META_MAPS, patch_key, patch_version

if TYPE_CHECKING:
    from collections.abc import Collection, Iterable, Mapping

# longest served range in blocks (a season or event base counts its own blocks); None: no cap
MAX_SPAN: int | None = None
# a range with fewer maps in units of 2+ maps is not served: this keeps the served set, and with it
# the export's size, as it was (docs/decisions.md, section 7)
MIN_RANGE_MAPS = 2


class RangeGame(NamedTuple):
    game: str
    patch: str
    unit: tuple[str, str, str]  # map, event, season
    players: frozenset[str]
    season: str
    event: str  # the event's window key


@dataclass(frozen=True, slots=True)
class Served:
    kind: str  # meta | range | season_range | event_range
    base: str  # "", a season or an event key
    first: str  # first and last patch the team played inside the window
    last: str
    lo: int  # patch indexes (version order) of the blocks the range covers
    hi: int
    games: frozenset[str]
    maps: int  # kept maps


@dataclass(slots=True)
class TeamRanges:
    patches: list[str]  # played, in version order
    served: dict[str, Served] = field(default_factory=dict)
    unavailable: dict[str, tuple[str, int]] = field(default_factory=dict)  # key -> kind, maps (2+)
    unavailable_games: dict[str, frozenset[str]] = field(default_factory=dict)
    # key -> the window of the same maps it is not served as: a range with the maps of all, a
    # season, an event or an earlier range
    aliases: dict[str, str] = field(default_factory=dict)


def _cuts(g: RangeGame) -> list[tuple]:
    return [g.unit, *((g.unit, p) for p in sorted(g.players))]


def _bad(count: Counter) -> bool:
    return 1 in count.values()


def patch_blocks(games: Iterable[RangeGame]) -> list[list[str]]:
    found = list(games)
    patches = sorted({g.patch for g in found}, key=patch_version)
    total: Counter = Counter(c for g in found for c in _cuts(g))
    per: dict[str, Counter] = {p: Counter() for p in patches}
    for g in found:
        per[g.patch].update(c for c in _cuts(g) if total[c] >= MIN_RANGE_MAPS)

    def tally(block: list[str]) -> Counter:
        tallied: Counter = Counter()
        for p in block:
            tallied.update(per[p])
        return tallied

    out: list[list[str]] = []
    cur: list[str] = []
    for p in patches:
        cur.append(p)
        if not _bad(tally(cur)):
            out.append(cur)
            cur = []
    # a rest with one map in a cut joins the blocks before it until no cut has one
    while cur and _bad(tally(cur)) and out:
        cur = out.pop() + cur
    return [*out, cur] if cur else out


def kept_maps(games: Collection[RangeGame]) -> int:
    units = Counter(g.unit for g in games)
    return sum(n for n in units.values() if n >= MIN_RANGE_MAPS)


def plan(
    games: Collection[RangeGame],
    fixed: Collection[frozenset[str]],
    names: Mapping[frozenset[str], str] | None = None,
) -> TeamRanges:
    patches = sorted({g.patch for g in games}, key=patch_version)
    out = TeamRanges(patches)
    blocks = patch_blocks(games)
    if not blocks:
        return out
    index = {p: i for i, p in enumerate(patches)}
    seen = {*fixed}
    named = dict(names or {})  # the games of a window -> its key, the first one wins
    bases = [
        ("range", "", list(games)),
        *(
            ("season_range", s, [g for g in games if g.season == s])
            for s in sorted({g.season for g in games})
        ),
        *(
            ("event_range", e, [g for g in games if g.event == e])
            for e in sorted({g.event for g in games})
        ),
    ]
    meta = _meta(games, blocks)
    for kind, base, mine in bases:
        for i in range(len(blocks)):
            for j in range(i, len(blocks)):
                span = {p for b in blocks[i : j + 1] for p in b}
                got = frozenset(g.game for g in mine if g.patch in span)
                if not got:
                    continue
                inside = [g for g in mine if g.game in got]
                first, last = (f(g.patch for g in inside) for f in (_oldest, _newest))
                key = patch_key(first, last, base)
                is_meta = kind == "range" and (i, j) == meta
                capped = MAX_SPAN is not None and j - i + 1 > MAX_SPAN
                if got in seen and not is_meta and named.get(got, key) != key:
                    out.aliases[key] = named[got]
                if (got in seen or capped or kept_maps(inside) < MIN_RANGE_MAPS) and not is_meta:
                    continue
                seen.add(got)
                named.setdefault(got, key)
                lo, hi = index[blocks[i][0]], index[blocks[j][-1]]
                out.served[key] = Served(
                    "meta" if is_meta else kind, base, first, last, lo, hi, got, kept_maps(inside)
                )
    _patch_spans(out, games, seen, named, index)
    _unavailable(out, bases, seen_sets={s.games for s in out.served.values()} | set(fixed))
    return out


# every from-to stretch of the patches the team played is served, so a coach can tick any patches
# and get the stretch from the first to the last one
def _patch_spans(
    out: TeamRanges,
    games: Collection[RangeGame],
    seen: set[frozenset[str]],
    named: dict[frozenset[str], str],
    index: Mapping[str, int],
) -> None:
    for a, first in enumerate(out.patches):
        for last in out.patches[a:]:
            key = patch_key(first, last)
            if key in out.served:
                continue
            span = set(out.patches[a : index[last] + 1])
            inside = [g for g in games if g.patch in span]
            got = frozenset(g.game for g in inside)
            # served even when all, an event or a season has the same maps: it is picked by patch
            out.aliases.pop(key, None)
            seen.add(got)
            named.setdefault(got, key)
            out.served[key] = Served(
                "range", "", first, last, index[first], index[last], got, kept_maps(inside)
            )


def _oldest(found: Iterable[str]) -> str:
    return min(found, key=patch_version)


def _newest(found: Iterable[str]) -> str:
    return max(found, key=patch_version)


# the latest blocks until META_MAPS kept maps: block indexes (first, last), or None
def _meta(games: Collection[RangeGame], blocks: list[list[str]]) -> tuple[int, int] | None:
    units = Counter(g.unit for g in games)
    for i in range(len(blocks) - 1, -1, -1):
        span = {p for b in blocks[i:] for p in b}
        kept = sum(1 for g in games if g.patch in span and units[g.unit] >= MIN_RANGE_MAPS)
        if kept >= META_MAPS:
            return i, len(blocks) - 1
    return None


# every range between two patches the base played, not served, with 2+ kept maps
def _unavailable(
    out: TeamRanges,
    bases: list[tuple[str, str, list[RangeGame]]],
    seen_sets: set[frozenset[str]],
) -> None:
    for kind, base, mine in bases:
        played = sorted({g.patch for g in mine}, key=patch_version)
        for a, first in enumerate(played):
            for last in played[a:]:
                span = [
                    g
                    for g in mine
                    if patch_version(first) <= patch_version(g.patch) <= patch_version(last)
                ]
                got = frozenset(g.game for g in span)
                key = patch_key(first, last, base)
                if key in out.served or got in seen_sets or kept_maps(span) < MIN_RANGE_MAPS:
                    continue
                seen_sets.add(got)
                out.unavailable[key] = (kind, kept_maps(span))
                out.unavailable_games[key] = got
