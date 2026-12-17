# Time windows: all games, a season, or one event (a split or tournament). Never day counts.
# The rule itself is SQL: services/rows.py `kept`.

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
OPPONENT_BASES = frozenset(
    {"all", "season", "meta", "last"}
)  # the kinds of window an opponent slices


def opponent_key(base: str, opponent: str) -> str:
    return f"{base}{OPP}{opponent}"


def is_opponent_window(key: str) -> bool:
    return OPP in key


# (base window, opponent slug); the opponent is "" for an ordinary window
def split_opponent(key: str) -> tuple[str, str]:
    base, _, opponent = key.partition(OPP)
    return base, opponent


# a bare range or a season or event with one
def is_patch_window(key: str) -> bool:
    return key.rpartition(SEP)[2].startswith(PATCHES)
