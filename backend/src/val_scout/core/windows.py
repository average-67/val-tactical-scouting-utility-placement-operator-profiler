# Time windows: all games, a season, or one event (a split or tournament). Never day counts.
# The rule itself is SQL: services/rows.py `kept`.

import re

from val_scout.core.last import last_count

ALL = "all"

# The comps and the veto follow the patch: the team's latest patches until 5 maps predicted its
# next comp and first ban better than its season, its event or all history (docs/decisions.md).
META_MAPS = 5
PATCHES = "patches-"
SEP = "~"  # a season or an event, then its patch range: "2025~patches-11.04-11.09"

# the kinds of window, as the export tags them, that sit inside all, a season or an event and are
# paired with them: the patch ranges and the last N maps
RANGED = frozenset({"meta", "range", "season_range", "event_range", "last"})


def patch_version(patch: str) -> tuple[int, ...]:
    return tuple(int(part) for part in patch.split(".") if part.isdigit())


def patch_key(first: str, last: str, base: str = "") -> str:
    found = f"{PATCHES}{first}-{last}"
    return f"{base}{SEP}{found}" if base else found


# The answers against one opponent (operator, its timing and the utility map) are counted in an
# inner window "<all, a season or the meta window>><opponent slug>"; it is stored as the base window
# with the opponent in its key and is never a window of its own.
OPP = ">"
OPPONENT = "opponent"  # the kind of such a window
OPPONENT_BASES = frozenset({"all", "season", "meta"})  # the kinds of window an opponent slices


def opponent_key(base: str, opponent: str) -> str:
    return f"{base}{OPP}{opponent}"


# (base window, opponent slug); the opponent is "" for an ordinary window
def split_opponent(key: str) -> tuple[str, str]:
    base, _, opponent = key.partition(OPP)
    return base, opponent


PATCH = re.compile(r"\d+(?:\.\d+)*")


# a bare range or a season or event with one
def is_patch_window(key: str) -> bool:
    return key.rpartition(SEP)[2].startswith(PATCHES)


# (base, first, last) of a patch-range key; base is "" for a bare range, else a season or an event
def split_key(key: str) -> tuple[str, str, str] | None:
    base, _, rest = key.rpartition(SEP)
    first, _, last = rest.removeprefix(PATCHES).partition("-")
    ok = rest.startswith(PATCHES) and PATCH.fullmatch(first) and PATCH.fullmatch(last)
    return (base, first, last) if ok else None


# a window key in words for the sheet: "patch 16.2", "patches 16.2 to 16.10", "all games"
def window_label(key: str) -> str:
    if key == ALL:
        return "all games"
    if (count := last_count(key)) is not None:
        return f"last {count} maps"
    found = split_key(key)
    if found is None:
        return key
    base, first, last = found
    span = f"patch {first}" if first == last else f"patches {first} to {last}"
    return f"{base}, {span}" if base else span
