from functools import cache

ALL = "all"
META_MAPS = 5
PATCHES = "patches-"
SEP = "~"

type Version = tuple[int, ...]


@cache
def patch_version(patch: str) -> Version:
    return tuple(int(part) for part in patch.split(".") if part.isdigit())


def patch_key(first: str, last: str, base: str = "") -> str:
    found = f"{PATCHES}{first}-{last}"
    return f"{base}{SEP}{found}" if base else found


def is_patch_window(key: str) -> bool:
    return key.rpartition(SEP)[2].startswith(PATCHES)


def window_scope(key: str) -> str:
    return key.partition(SEP)[0] if SEP in key else ALL if is_patch_window(key) else key


def patch_range(key: str) -> tuple[Version, Version] | None:
    if not is_patch_window(key):
        return None
    first, _, last = key.rpartition(SEP)[2].removeprefix(PATCHES).partition("-")
    return patch_version(first), patch_version(last)
