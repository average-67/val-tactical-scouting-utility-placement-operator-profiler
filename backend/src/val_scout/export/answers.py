# Only filter values and windows of 2+ maps pass the privacy floor; `export/check.py` verifies it.

from collections import Counter, defaultdict
from typing import TYPE_CHECKING

from val_scout.core.floor import MIN_GAMES
from val_scout.core.windows import PATCHES
from val_scout.export import keep
from val_scout.schemas.enums import Feature

KINDS = ("agent", "player")  # the filter kinds a request can use

if TYPE_CHECKING:
    from collections.abc import Iterable

    from sqlalchemy import Connection


def row(feature: str, payload: object, **key: str | None) -> dict[str, object]:
    return {"feature": feature, **{k: v or "" for k, v in key.items()}, "payload": payload}


def _shown(counts: Counter[str]) -> list[tuple[str, int]]:
    return sorted(
        ((v, n) for v, n in counts.items() if n >= MIN_GAMES), key=lambda r: (-r[1], r[0])
    )


def _windows(found: Iterable[keep.Kept]) -> dict[str, object]:
    windows = [{"value": w, "games": n} for w, n in _shown(Counter(k.window for k in found))]
    meta = next((w for w in windows if str(w["value"]).startswith(PATCHES)), None)
    return {"windows": windows, "meta": meta}


# `groups` lists (window, maps) per team with kept games.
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
            out.append(row(Feature.filters, {"values": values, **windows}, team=team, map=m))
        values = [
            {"kind": k, "value": v, "games": n}
            for (k, v), n in sorted(total.items(), key=lambda kv: (kv[0][0], -kv[1], kv[0][1]))
        ]
        out.append(row(Feature.filters, {"values": values, **_windows(by_team[team])}, team=team))
    return out
