# The filter values of each team in the app database: the agent and player values and the windows,
# each with the team's kept maps behind it, per kept map and over all maps.
#
# The floor is applied here: only values and windows of 2+ maps; `export/check.py` verifies it.

from collections import Counter, defaultdict
from typing import TYPE_CHECKING

from val_scout.core.floor import MIN_GAMES
from val_scout.export import keep
from val_scout.schemas.enums import Feature

KINDS = ("agent", "player")  # the filter kinds a request can use

if TYPE_CHECKING:
    from collections.abc import Iterable

    from sqlalchemy import Connection


# One row of the answers table; a key part left out is "".
def row(feature: str, payload: object, **key: str | None) -> dict[str, object]:
    return {"feature": feature, **{k: v or "" for k, v in key.items()}, "payload": payload}


# (value, maps) of 2+ maps, most maps first, ties by value
def _shown(counts: Counter[str]) -> list[tuple[str, int]]:
    return sorted(
        ((v, n) for v, n in counts.items() if n >= MIN_GAMES), key=lambda r: (-r[1], r[0])
    )


def _windows(found: Iterable[keep.Kept]) -> list[dict[str, object]]:
    return [{"value": w, "games": n} for w, n in _shown(Counter(k.window for k in found))]


# The filter rows of every team; `groups` lists (window, maps) per team it has kept games in.
def filters(conn: Connection, groups: dict[str, list[tuple[str, list[str]]]]) -> list[dict]:
    by_team: dict[str, list[keep.Kept]] = defaultdict(list)
    for k in keep.windows(conn):
        by_team[k.team].append(k)
    # (team, map) -> kind -> value -> its games
    played: dict[tuple[str, str], dict[str, dict[str, set[str]]]] = defaultdict(
        lambda: {kind: defaultdict(set) for kind in KINDS}
    )
    for r in keep.team_rosters(conn):
        if r.agent is not None:
            played[r.team, r.map]["agent"][r.agent].add(r.game)
        played[r.team, r.map]["player"][r.player].add(r.game)
    out: list[dict] = []
    for team, by_window in groups.items():
        # the all-maps values are the sum of the published per-map ones, so no difference shows
        # one game
        total: Counter[tuple[str, str]] = Counter()
        for m in sorted({m for _, maps in by_window for m in maps}):
            shown = [
                (kind, v, n)
                for kind, found in played[team, m].items()
                for v, n in _shown(Counter({v: len(g) for v, g in found.items()}))
            ]
            total.update({(k, v): n for k, v, n in shown})
            values = [{"kind": k, "value": v, "games": n} for k, v, n in shown]
            windows = _windows(k for k in by_team[team] if k.map == m)
            out.append(
                row(Feature.filters, {"values": values, "windows": windows}, team=team, map=m)
            )
        values = [
            {"kind": k, "value": v, "games": n}
            for (k, v), n in sorted(total.items(), key=lambda kv: (kv[0][0], -kv[1], kv[0][1]))
        ]
        windows = _windows(by_team[team])
        out.append(row(Feature.filters, {"values": values, "windows": windows}, team=team))
    return out
