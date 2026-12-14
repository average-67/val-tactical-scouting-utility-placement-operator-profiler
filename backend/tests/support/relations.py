# Answer builders shared by the relation and settle tests.

from typing import Any


def rate(n: int, *, x: int = 0, unit: str = "maps") -> dict[str, Any]:
    return {"x": x, "n": n, "unit": unit, "hidden": False}


def overview(total: int, *parts: int) -> dict[str, Any]:
    return {
        "economy": [],
        "sides": [],
        "maps_played": total,
        "rounds": 0,
        "maps": [{"map": f"m{i}", "maps": rate(n), "rounds": rate(0)} for i, n in enumerate(parts)],
    }


def vmap(name: str, *, first: int, decider: int, n: int = 5) -> dict[str, Any]:
    def rs(x: int) -> dict[str, Any]:
        return rate(n, x=x, unit="series")

    return {
        "map": name,
        "bans": rs(0),
        "picks": rs(0),
        "first_bans": rs(first),
        "decider": rs(decider),
    }


def veto_body(*maps: dict[str, Any]) -> dict[str, Any]:
    return {"maps": list(maps), "after": [], "usual": [], "thin": True}


TREE = [("all", ["2025"]), ("2025", ["a", "b"])]


def player(x: int, n: int) -> dict[str, Any]:
    return {
        "name": "cid",
        "maps": rate(n, x=x),
        "agents": [{"agent": "jett", "maps": rate(x, x=x)}],
    }


def slice_players(x: int, n: int) -> dict[str, Any]:
    return {"players": [player(x, n)]}


KINDS = {
    ("t", "all"): "all",
    ("t", "patches-1-2"): "range",
    ("t", "patches-1-3"): "range",
    ("t", "patches-3-3"): "range",
}


MEMBERS = {
    ("t", "all"): frozenset("abcdef"),
    ("t", "patches-1-2"): frozenset("abcd"),
    ("t", "patches-1-3"): frozenset("abcde"),
    ("t", "patches-3-3"): frozenset("e"),
}
