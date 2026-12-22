from collections import Counter, defaultdict
from typing import TYPE_CHECKING

from val_scout.core.windows import ALL, patch_version
from val_scout.dao.build_reads import kept as kept_reads
from val_scout.export import kept_rows
from val_scout.schemas.enums import Feature
from val_scout.services import rows

KINDS = ("agent", "player")

if TYPE_CHECKING:
    from collections.abc import Collection, Iterable, Mapping
    from datetime import datetime

    from sqlalchemy import Connection


def row(feature: str, payload: object, **key: str | None) -> dict[str, object]:
    return {"feature": feature, **{k: v or "" for k, v in key.items()}, "payload": payload}


def _shown(counts: Counter[str]) -> list[tuple[str, int]]:
    return sorted(counts.items(), key=lambda r: (-r[1], r[0]))


def _entries(
    found: Iterable[kept_rows.Kept],
    dropped: Mapping[str, str],
    started: Mapping[str, datetime],
    detail: Collection[str],
) -> list[dict]:
    kept = list(found)
    counts = Counter(k.window for k in kept)
    kinds = {k.window: k.kind for k in kept}
    games: dict[str, set[str]] = defaultdict(set)
    for k in kept:
        games[k.window].add(k.game)
    shown = _shown(counts)
    # windows with the same kept maps name each other, and so do the keys that were not served
    # because their maps equal one of them (`dropped`: key -> its window)
    same: dict[frozenset[str], list[str]] = defaultdict(list)
    for w, _ in shown:
        same[frozenset(games[w])].append(w)
    entries = []
    for w, n in shown:
        mine = same[frozenset(games[w])]
        keys = [o for o in mine if o != w] + [a for a, c in dropped.items() if c in mine]
        days = sorted(started[g].date().isoformat() for g in games[w] if g in started)
        entries.append(
            {
                "value": w,
                "played": n,
                "detail": len(games[w].intersection(detail)),
                "kind": kinds[w],
                "also": sorted(keys),
                "first": days[0] if days else None,
                "last": days[-1] if days else None,
            }
        )
    return entries


def _body(entries: list[dict]) -> dict[str, object]:
    return {
        "windows": entries,
        "meta": next((e for e in entries if e["kind"] == "meta"), None),
        "seasons": [e for e in entries if e["kind"] == "season"],
        "events": [e for e in entries if e["kind"] == "event"],
    }


def _patches(found: Iterable[kept_rows.Kept], patch_of: dict[str, str]) -> list[dict[str, object]]:
    kept = list(found)
    games_by_patch: dict[str, set[str]] = defaultdict(set)
    for k in kept:
        if k.window == ALL and k.game in patch_of:
            games_by_patch[patch_of[k.game]].add(k.game)
    return [
        {
            "patch": patch,
            "played": len(games),
            "seasons": sorted({k.window for k in kept if k.kind == "season" and k.game in games}),
            "events": sorted({k.window for k in kept if k.kind == "event" and k.game in games}),
        }
        for patch, games in sorted(games_by_patch.items(), key=lambda r: patch_version(r[0]))
    ]


def filters(conn: Connection, groups: dict[str, list[tuple[str, list[str]]]]) -> list[dict]:
    by_team: dict[str, list[kept_rows.Kept]] = defaultdict(list)
    for k in kept_rows.windows(conn):
        by_team[k.team].append(k)
    # (team, map) -> kind -> value -> its games
    played: dict[tuple[str, str], dict[str, dict[str, set[str]]]] = defaultdict(
        lambda: {kind: defaultdict(set) for kind in KINDS}
    )
    for r in kept_rows.team_rosters(conn):
        if r.agent is not None:
            played[r.team, r.map]["agent"][r.agent].add(r.game)
        played[r.team, r.map]["player"][r.player].add(r.game)
    patch_of = {g: p for g, p in kept_reads.game_patches(conn) if p}
    detail = {g for (g,) in kept_reads.detail_game_ids(conn)}
    started = {g.game: g.started_at for g in kept_rows.team_games(conn) if g.started_at}
    ids, plan = rows.team_ids(conn), rows.range_plan(conn)
    out: list[dict] = []
    for team, by_window in groups.items():
        tr = plan.get(ids[team])
        dropped = tr.aliases if tr else {}
        total: Counter[tuple[str, str]] = Counter()
        for m in sorted({m for _, maps in by_window for m in maps}):
            shown = [
                (kind, v, n)
                for kind, found in played[team, m].items()
                for v, n in _shown(Counter({v: len(g) for v, g in found.items()}))
            ]
            total.update({(k, v): n for k, v, n in shown})
            values = [{"kind": k, "value": v, "played": n} for k, v, n in shown]
            here = [k for k in by_team[team] if k.map == m]
            body = {
                "values": values,
                **_body(_entries(here, dropped, started, detail)),
                "patches": _patches(here, patch_of),
            }
            out.append(row(Feature.filters, body | {"unavailable": []}, team=team, map=m))
        values = [
            {"kind": k, "value": v, "played": n}
            for (k, v), n in sorted(total.items(), key=lambda kv: (kv[0][0], -kv[1], kv[0][1]))
        ]
        body = {"values": values, **_body(_entries(by_team[team], dropped, started, detail))}
        body |= {"patches": _patches(by_team[team], patch_of)}
        body["event_names"] = {
            k.window: k.label for k in by_team[team] if k.kind == "event" and k.label
        }
        # ranges with 2+ maps that are not served, with their maps (the range floor drops the rest)
        body["unavailable"] = (
            [
                {
                    "value": k,
                    "played": n,
                    "detail": len(tr.unavailable_games[k] & detail),
                    "kind": kind,
                    "first": None,
                    "last": None,
                }
                for k, (kind, n) in sorted(
                    tr.unavailable.items(), key=lambda item: (-item[1][1], item[0])
                )
            ]
            if tr
            else []
        )
        out.append(row(Feature.filters, body, team=team))
    return out


# an opponent's map must have these stored to count as `detail`, so each one answers 200
SLICE_FEATURES = (
    Feature.operator,
    Feature.operator_timing,
    Feature.maps_utility,
    Feature.maps_fights,
    Feature.spots,
)


# per team and window: each opponent met, with every map against it; `detail` counts the maps with
# round detail where the slices are stored
def opponent_rows(conn: Connection, found: Iterable[dict]) -> list[dict]:
    stored = {
        (r["feature"], r["team"], r["window"], r.get("map", ""), r["opponent"])
        for r in found
        if r.get("opponent") and r["payload"] not in ([], {}, None)
    }
    sides: dict[str, set[str]] = defaultdict(set)
    for g in kept_rows.team_games(conn):
        sides[g.game].add(g.team)
    games: dict[tuple[str, str, str], dict[str, set[str]]] = defaultdict(lambda: defaultdict(set))
    for k in kept_rows.windows(conn):
        for opponent in sides[k.game] - {k.team}:
            games[k.team, k.window, opponent][k.map].add(k.game)
    detail = {g for (g,) in kept_reads.detail_game_ids(conn)}
    by_window: dict[tuple[str, str], list[dict]] = defaultdict(list)
    for (team, window, opponent), maps in sorted(games.items()):
        whole = (Feature.operator, team, window, "", opponent) in stored
        cut = {
            m for m in maps if all((f, team, window, m, opponent) in stored for f in SLICE_FEATURES)
        }
        by_window[team, window].append(
            {
                "team": opponent,
                "played": sum(len(g) for g in maps.values()),
                "detail": sum(len(g & detail) for g in maps.values()) if whole else 0,
                "by_map": [
                    {"map": m, "played": len(g), "detail": len(g & detail) if m in cut else 0}
                    for m, g in sorted(maps.items())
                ],
            }
        )

    return [
        row(Feature.filters, {"opponents": entries}, team=team, window=window)
        for (team, window), entries in sorted(by_window.items())
    ]
