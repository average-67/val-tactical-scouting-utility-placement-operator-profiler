# Time windows: all games, a season, or one event (a split or tournament). Never day counts.
# The rule itself is SQL: services/rows.py `kept`.

ALL = "all"

# The comps and the veto follow the patch: the team's latest patches until 5 maps predicted its
# next comp and first ban better than its season, its event or all history (docs/decisions.md).
META_MAPS = 5
PATCHES = "patches-"


def patch_version(patch: str) -> tuple[int, ...]:
    return tuple(int(part) for part in patch.split(".") if part.isdigit())


def patch_key(first: str, last: str) -> str:
    return f"{PATCHES}{first}-{last}"


# a window key in words for the sheet: "patch 16.2", "patches 16.2 to 16.10", "all games"
def window_label(key: str) -> str:
    if key == ALL:
        return "all games"
    if not key.startswith(PATCHES):
        return key
    first, _, last = key.removeprefix(PATCHES).partition("-")
    return f"patch {first}" if first == last else f"patches {first} to {last}"
