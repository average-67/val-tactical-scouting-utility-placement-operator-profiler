# Only filter values and windows of 2+ maps pass the privacy floor; `export/check.py` verifies it.

from collections import Counter, defaultdict
from typing import TYPE_CHECKING

from sqlalchemy import select

from val_scout.core.floor import MIN_GAMES, one_game
from val_scout.core.windows import ALL, patch_version, split_opponent
from val_scout.dao.build_schema import game_team
from val_scout.export import keep
from val_scout.schemas.enums import Feature
from val_scout.services import rows

KINDS = ("agent", "player")  # the filter kinds a request can use

if TYPE_CHECKING:
    from collections.abc import Callable, Iterable, Mapping

    from sqlalchemy import Connection


def row(feature: str, payload: object, **key: str | None) -> dict[str, object]:
    return {"feature": feature, **{k: v or "" for k, v in key.items()}, "payload": payload}


def _shown(counts: Counter[str]) -> list[tuple[str, int]]:
    return sorted(
        ((v, n) for v, n in counts.items() if n >= MIN_GAMES), key=lambda r: (-r[1], r[0])
    )


def _windows(found: Iterable[keep.Kept], dropped: Mapping[str, str]) -> dict[str, object]:
    kept = list(found)
    counts = Counter(k.window for k in kept)
    kinds = {k.window: k.kind for k in kept}
    games: dict[str, set[str]] = defaultdict(set)
    for k in kept:
        games[k.window].add(k.game)
    shown = [(w, n) for w, n in _shown(counts)]
    # windows with the same kept maps name each other, and so do the keys that were not served
    # because their maps equal one of them (`dropped`: key -> its window)
    same: dict[frozenset[str], list[str]] = defaultdict(list)
    for w, _ in shown:
        same[frozenset(games[w])].append(w)
    entries = []
    for w, n in shown:
        mine = same[frozenset(games[w])]
        keys = [o for o in mine if o != w] + [a for a, c in dropped.items() if c in mine]
        entries.append({"value": w, "games": n, "kind": kinds[w], "also": sorted(keys)})
    return {
        "windows": entries,
        "meta": next((e for e in entries if e["kind"] == "meta"), None),
        "seasons": [e for e in entries if e["kind"] == "season"],
        "events": [e for e in entries if e["kind"] == "event"],
    }


# the team's maps on each patch (2+), by version
def _patches(found: Iterable[keep.Kept], patch_of: dict[str, str]) -> list[dict[str, object]]:
    kept = list(found)
    games_by_patch: dict[str, set[str]] = defaultdict(set)
    for k in kept:
        if k.window == ALL and k.game in patch_of:
            games_by_patch[patch_of[k.game]].add(k.game)
    return [
        {
            "patch": patch,
            "games": len(games),
            "seasons": sorted({k.window for k in kept if k.kind == "season" and k.game in games}),
            "events": sorted({k.window for k in kept if k.kind == "event" and k.game in games}),
        }
        for patch, games in sorted(games_by_patch.items(), key=lambda r: patch_version(r[0]))
        if len(games) >= MIN_GAMES
    ]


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
    patch_of = {g: p for g, p in conn.execute(select(game_team.c.game_id, game_team.c.patch)) if p}
    ids, plan, last = rows.team_ids(conn), rows.range_plan(conn), rows.last_plan(conn)
    out: list[dict] = []
    for team, by_window in groups.items():
        tr, lp = plan.get(ids[team]), last.get(ids[team])
        dropped = tr.aliases if tr else {}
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
            here = [k for k in by_team[team] if k.map == m]
            body = {
                "values": values,
                **_windows(here, dropped),
                "patches": _patches(here, patch_of),
            }
            out.append(row(Feature.filters, body | {"unavailable": []}, team=team, map=m))
        values = [
            {"kind": k, "value": v, "games": n}
            for (k, v), n in sorted(total.items(), key=lambda kv: (kv[0][0], -kv[1], kv[0][1]))
        ]
        body = {"values": values, **_windows(by_team[team], dropped)}
        body |= {"patches": _patches(by_team[team], patch_of)}
        # ranges with 2+ maps that are not served, with their maps: the floor drops the rest
        body["unavailable"] = (
            [
                {"value": k, "games": n, "kind": kind}
                for k, (kind, n) in sorted(tr.unavailable.items(), key=lambda r: (-r[1][1], r[0]))
            ]
            if tr
            else []
        ) + (
            [{"value": k, "games": n, "kind": "last"} for k, n in sorted(lp.unavailable.items())]
            if lp
            else []
        )
        out.append(row(Feature.filters, body, team=team))
    return out


# the answers a listed opponent (and each listed map against it) must have stored: then every
# choice /filters lists answers 200
SLICE_FEATURES = (Feature.operator, Feature.operator_timing, Feature.maps_utility, Feature.spots)


# per team and window: each opponent whose slice of the Operator is stored, with its maps and the
# maps against it on which every sliced answer is stored
def opponent_rows(conn: Connection, found: Iterable[dict]) -> list[dict]:
    stored = {
        (r["feature"], r["team"], r["window"], r.get("map", ""), r["opponent"])
        for r in found
        if r.get("opponent") and r["payload"] not in ([], {}, None)
    }
    games: dict[tuple[str, str, str], dict[str, set[str]]] = defaultdict(lambda: defaultdict(set))
    for k in keep.opponent_windows(conn):
        base, opponent = split_opponent(k.window)
        games[k.team, base, opponent][k.map].add(k.game)
    by_window: dict[tuple[str, str], list[dict]] = defaultdict(list)
    for (team, window, opponent), maps in sorted(games.items()):
        if (Feature.operator, team, window, "", opponent) not in stored:
            continue
        on = [
            {"map": m, "maps": len(g)}
            for m, g in sorted(maps.items())
            if all((f, team, window, m, opponent) in stored for f in SLICE_FEATURES)
        ]
        total = sum(len(g) for g in maps.values())
        by_window[team, window].append({"team": opponent, "maps": total, "by_map": on})
    base: Counter[tuple[str, str, str]] = Counter()  # kept maps per team, window and map ("" all)
    for k in keep.windows(conn):
        base[k.team, k.window, k.map] += 1
        base[k.team, k.window, ""] += 1
    for (team, window), entries in by_window.items():
        settle_counts(map_relations(entries, lambda m, t=team, w=window: base[t, w, m]))
    return [
        row(Feature.filters, {"opponents": entries}, team=team, window=window)
        for (team, window), entries in sorted(by_window.items())
    ]


# A total minus its shown parts must not be one map: the window's maps over the opponents' (on
# all maps and on each map), and each opponent's maps over its maps per map. A total is a count or
# an entry whose `maps` may be hidden later; a hidden count is null.
type Relation = tuple[int | dict, list[dict]]


def map_relations(entries: list[dict], total: Callable[[str], int]) -> list[Relation]:
    out: list[Relation] = [(total(""), entries)]
    out += [
        (total(m), [b for e in entries for b in e["by_map"] if b["map"] == m])
        for m in sorted({b["map"] for e in entries for b in e["by_map"]})
    ]
    out += [(e, e["by_map"]) for e in entries]
    return out


def one_map_left(relation: Relation) -> bool:
    total, parts = relation
    found = total["maps"] if isinstance(total, dict) else total
    shown = sum(p["maps"] for p in parts if p["maps"] is not None)
    return found is not None and one_game(found - shown)


# hide the smallest shown part of a relation that leaves one map, until none does
def settle_counts(relations: list[Relation]) -> None:
    while bad := next((r for r in relations if one_map_left(r)), None):
        min((p for p in bad[1] if p["maps"] is not None), key=lambda p: p["maps"])["maps"] = None
