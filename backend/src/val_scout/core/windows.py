from functools import cache

ALL = "all"
PATCHES = "patches-"
SEP = "~"
OR = ","

type Version = tuple[int, ...]


@cache
def patch_version(patch: str) -> Version:
    return tuple(int(part) for part in patch.split(".") if part.isdigit())


def is_patch_window(key: str) -> bool:
    return key.rpartition(SEP)[2].startswith(PATCHES)


def window_scope(key: str) -> str:
    return key.partition(SEP)[0] if SEP in key else ALL if is_patch_window(key) else key


@cache
def scope_parts(key: str) -> frozenset[str]:
    scope = window_scope(key)
    return frozenset() if scope == ALL else frozenset(scope.split(OR))


def patch_ends(key: str) -> tuple[str, str] | None:
    if not is_patch_window(key):
        return None
    first, _, last = key.rpartition(SEP)[2].removeprefix(PATCHES).partition("-")
    return first, last


def patch_range(key: str) -> tuple[Version, Version] | None:
    ends = patch_ends(key)
    return (patch_version(ends[0]), patch_version(ends[1])) if ends else None


def one_spelling(key: str) -> str:
    scope, sep, patches = key.partition(SEP)
    return OR.join(sorted(set(scope.split(OR)))) + sep + patches
