# Pure counting rules of the feed reader, on plain values: round clock, plant spacing, the round a
# cast falls in, and where an Operator came from.


import bisect

FAR = 1500.0  # cm: an attacker this far from the spike at the plant counts as spread out
# the Operator profiler tracks snipers and the Odin, as the brief asks
SNIPERS = frozenset({"operator", "outlaw", "marshal", "odin"})
OPERATOR_PRICE = 4500  # credits: a player who spent at least this in the buy phase bought it


def sniper(items: list[str]) -> str | None:
    return next((i for i in items if i in SNIPERS), None)


# seconds since the end of the buy phase (negative in it); None before the buy phase ends
def clock(at: float, freeze_end: float | None) -> float | None:
    return None if freeze_end is None else round(at - freeze_end, 2)


# (alive, far): attackers alive at the plant, and those of them more than FAR from the spike
def spacing(spike: dict, mates: list[dict]) -> tuple[int, int]:
    alive = far = 0
    for p in mates:
        q = p.get("position")
        if p.get("alive") and q and spike:
            alive += 1
            far += (q["x"] - spike["x"]) ** 2 + (q["y"] - spike["y"]) ** 2 > FAR**2
    return alive, far


# index of the last round started at or before `at` (`starts` sorted), or None before the first
def round_at(starts: list[float], at: float) -> int | None:
    i = bisect.bisect_right(starts, at) - 1
    return None if i < 0 else i


# Set `op_source` on each loadout holding an Operator at the end of the buy phase.
#
# kept: the holder had it at round start; bought: the holder spent its price; passed: a
# teammate had one at round start and not after; dropped: a teammate spent its price and
# holds none; unclear otherwise (no full state at round start). Mid-round pickups are not seen.
def operator_sources(loadouts: list[dict], start: dict[tuple[str, int, str], tuple]) -> None:
    teams: dict[tuple[str, int, str], list[dict]] = {}
    for lo in loadouts:
        lo["op_source"] = None
        teams.setdefault((lo["game_id"], lo["round"], lo["team_id"]), []).append(lo)
    for mates in teams.values():
        for lo in mates:
            if lo["sniper"] == "operator":
                others = [m for m in mates if m is not lo and m["sniper"] != "operator"]
                lo["op_source"] = _source(lo, others, start)


def _had(lo: dict, start: dict) -> bool:
    return start.get((lo["game_id"], lo["round"], lo["player_id"]), (False, None))[0]


def _spent(lo: dict, start: dict) -> int:
    had = start.get((lo["game_id"], lo["round"], lo["player_id"]), (False, None))[1]
    return had - lo["money"] if had is not None and lo["money"] is not None else 0


def _source(lo: dict, others: list[dict], start: dict) -> str:
    if (lo["game_id"], lo["round"], lo["player_id"]) not in start:
        return "unclear"
    if _had(lo, start):
        return "kept"
    if _spent(lo, start) >= OPERATOR_PRICE:
        return "bought"
    if any(_had(m, start) for m in others):
        return "passed"
    if any(_spent(m, start) >= OPERATOR_PRICE for m in others):
        return "dropped"
    return "unclear"
